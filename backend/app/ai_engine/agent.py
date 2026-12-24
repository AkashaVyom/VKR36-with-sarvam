"""The conversation: understand the caller, look things up in the ERP and reply.

Safety rules:
- Stock and prices are read from the database for every reply and placed in fixed sentences.
- The agent changes no stock. An order becomes a request that staff must approve.
- Dosage questions are never answered, and possible poisoning is sent to emergency services.
"""

import uuid
from dataclasses import dataclass, field
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.ai_engine import shop_info
from app.ai_engine.phrases import say
from app.ai_engine.understand import (
    Catalogue,
    Understood,
    find_phone,
    find_quantity,
    has,
    script_language,
    tokens,
    understand_simply,
    understand_with_ai,
    urgent_intent,
)
from app.core.config import get_settings
from app.inventory.service import next_number, stock_subquery
from app.models.tenant.agent import AgentConversation, AgentMessage, AgentSettings, AgentUsage, OrderRequest
from app.models.tenant.commerce import Product
from app.models.tenant.models import BusinessProfile
from app.tenancy.access import TenantAccess, business_today
from app.voice_engine import provider
from app.voice_engine.errors import VoiceError


def plain(value: Decimal) -> str:
    return f"{Decimal(value).normalize():f}"


@dataclass
class Reply:
    text: str
    source: str | None = None


@dataclass
class Turn:
    """One caller message being answered."""

    access: TenantAccess
    conversation: AgentConversation
    settings: AgentSettings
    shop: str
    text: str
    ai_allowed: bool = True
    show_price: bool = True
    max_requests: int | None = None  # order requests one conversation may send
    notes: list[str] = field(default_factory=list)

    @property
    def language(self) -> str:
        return self.conversation.language

    def say(self, key: str, **values: object) -> str:
        return say(key, self.language, shop=self.shop, **values)


async def get_agent_settings(access: TenantAccess) -> AgentSettings:
    await access.db.execute(
        pg_insert(AgentSettings)
        .values(id=1, language="te", share_quantity=False, voice="priya", daily_limit=100, provider="auto")
        .on_conflict_do_nothing()
    )
    return (await access.db.execute(select(AgentSettings).where(AgentSettings.id == 1))).scalar_one()


async def shop_name(access: TenantAccess) -> str:
    profile = (await access.db.execute(select(BusinessProfile).limit(1))).scalar_one_or_none()
    return getattr(profile, "display_name", None) or getattr(profile, "legal_name", None) or "our shop"


async def use_allowance(access: TenantAccess, settings: AgentSettings) -> bool:
    """Count one AI request against today's limit. The count is saved even if the request then fails."""
    limit = min(settings.daily_limit, get_settings().SARVAM_DAILY_LIMIT_PER_BUSINESS)
    today = await business_today(access.db)
    if limit <= 0:
        return False
    counted = await access.db.execute(
        pg_insert(AgentUsage)
        .values(day=today, calls=1)
        .on_conflict_do_update(
            index_elements=["day"], set_={"calls": AgentUsage.calls + 1}, where=AgentUsage.calls < limit
        )
        .returning(AgentUsage.calls)
    )
    allowed = counted.scalar_one_or_none() is not None
    await access.db.commit()
    return allowed


async def _ask_ai(turn: Turn) -> bool:
    if not turn.ai_allowed or not provider.is_ready(turn.settings.provider):
        return False
    return await use_allowance(turn.access, turn.settings)


async def _stock(turn: Turn, product_id: uuid.UUID) -> tuple[Product, Decimal] | None:
    stock = stock_subquery(await business_today(turn.access.db))
    row = (
        await turn.access.db.execute(
            select(Product, stock.c.sellable)
            .outerjoin(stock, stock.c.product_id == Product.id)
            .where(Product.id == product_id, Product.is_active)
            .execution_options(populate_existing=True)
        )
    ).first()
    return (row[0], Decimal(row[1] or 0)) if row else None


async def _describe(turn: Turn, product: Product, want: Decimal | None) -> Reply:
    found = await _stock(turn, product.id)
    if found is None:
        return Reply(turn.say("not_found"))
    product, have = found
    state = {"product_id": str(product.id)}
    price = (
        turn.say("price", price=plain(product.sale_price), unit=product.unit)
        if product.sale_price > 0 and turn.show_price
        else turn.say("no_price")
    )
    if have <= 0:
        parts = [turn.say("out_of_stock", name=product.name), price]
    elif want and want > have:
        parts = [turn.say("not_enough", name=product.name, want=plain(want), unit=product.unit)]
        state |= {"step": "qty"}
    else:
        key = "in_stock_qty" if turn.settings.share_quantity else "in_stock"
        parts = [
            turn.say(key, name=product.name, have=plain(have), unit=product.unit),
            price,
            turn.say("offer"),
        ]
        state |= {"step": "offer"} | ({"qty": plain(want)} if want else {})
    turn.conversation.state = state
    turn.notes.append(f"Asked about {product.name}.")
    return Reply(" ".join(parts), f"Live stock: {product.sku}")


async def _continue_order(turn: Turn) -> Reply:
    """Ask for the next missing detail, or read the request back."""
    state = dict(turn.conversation.state)
    found = await _stock(turn, uuid.UUID(state["product_id"]))
    if found is None:
        turn.conversation.state = {}
        return Reply(turn.say("not_found"))
    product, have = found
    source = f"Live stock: {product.sku}"
    if have <= 0:
        turn.conversation.state = {"product_id": state["product_id"]}
        return Reply(turn.say("out_of_stock", name=product.name), source)
    want = Decimal(state["qty"]) if state.get("qty") else None
    if want and want > have:
        state.pop("qty")
        turn.conversation.state = state | {"step": "qty"}
        return Reply(turn.say("not_enough", name=product.name, want=plain(want), unit=product.unit), source)
    if not want:
        step, text = "qty", turn.say("ask_qty", name=product.name, unit=product.unit)
    elif not state.get("name"):
        step, text = "name", turn.say("ask_name")
    elif not state.get("phone"):
        step, text = "phone", turn.say("ask_phone")
    else:
        step = "confirm"
        spoken_phone = " ".join(state["phone"])
        text = turn.say(
            "confirm", name=product.name, want=plain(want), unit=product.unit, caller=state["name"], phone=spoken_phone
        )
    turn.conversation.state = state | {"step": step}
    return Reply(text)


async def _send_order(turn: Turn) -> Reply:
    state = turn.conversation.state
    found = await _stock(turn, uuid.UUID(state["product_id"]))
    if found is None or found[1] < Decimal(state["qty"]):
        return await _continue_order(turn)
    product = found[0]
    db = turn.access.db
    if turn.max_requests is not None and await _too_many_requests(turn, state["phone"]):
        turn.conversation.needs_person = True
        turn.conversation.state = {}
        return Reply(turn.say("person"))
    request = OrderRequest(
        id=uuid.uuid4(),
        number=await next_number(db, "order_request", "REQ"),
        conversation_id=turn.conversation.id,
        product_id=product.id,
        qty=Decimal(state["qty"]),
        quoted_price=product.sale_price,
        caller_name=state["name"],
        caller_phone=state["phone"],
    )
    db.add(request)
    turn.access.audit("order_request_created", "order_request", request.id, {"number": request.number})
    turn.notes.append(f"Requested {plain(request.qty)} {product.unit} of {product.name} ({request.number}).")
    turn.conversation.state = {"product_id": str(product.id)}
    return Reply(turn.say("order_sent", number=request.number), f"Order request {request.number}")


async def _too_many_requests(turn: Turn, phone: str) -> bool:
    """Stops one visitor of the public page from filling the shop's list with requests."""
    waiting = select(func.count(OrderRequest.id))
    here = await turn.access.db.execute(waiting.where(OrderRequest.conversation_id == turn.conversation.id))
    same_phone = await turn.access.db.execute(
        waiting.where(OrderRequest.caller_phone == phone, OrderRequest.status == "pending")
    )
    return here.scalar_one() >= turn.max_requests or same_phone.scalar_one() >= turn.max_requests


async def _order_step(turn: Turn, words: list[str]) -> Reply | None:
    """Handle a reply to the question the agent just asked. None means the caller changed the subject."""
    state = dict(turn.conversation.state)
    step = state.get("step")
    if step and has(words, "no") and len(words) <= 4:
        turn.conversation.state = {"product_id": state["product_id"]}
        return Reply(turn.say("order_cancelled"))
    if step == "offer" and has(words, "yes") and len(words) <= 4:
        return await _continue_order(turn)
    if step == "qty" and (quantity := find_quantity(turn.text, set())) and len(words) <= 5:
        turn.conversation.state = state | {"qty": plain(quantity)}
        return await _continue_order(turn)
    has_digits = any(w[0].isdigit() for w in words)
    if step == "name" and 1 <= len(words) <= 8 and FOLLOW_UP.isdisjoint(words) and not has_digits:
        turn.conversation.state = state | {"name": clean_name(turn.text)}
        return await _continue_order(turn)
    if step == "phone":
        if phone := find_phone(turn.text):
            turn.conversation.state = state | {"phone": phone}
            return await _continue_order(turn)
        if has_digits:
            return Reply(turn.say("ask_phone"))
    if step == "confirm" and has(words, "yes") and len(words) <= 5:
        return await _send_order(turn)
    return None


def clean_name(text: str) -> str:
    name = " ".join(text.split()).strip(" .!?।,")
    for opening in ("my name is ", "this is ", "i am ", "i'm ", "name is ", "నా పేరు ", "मेरा नाम ", "मैं "):
        if name.lower().startswith(opening):
            name = name[len(opening) :]
            break
    return (name.removesuffix(" है").removesuffix(" हूँ").strip() or text.strip())[:200]


async def _shop_answer(turn: Turn) -> Reply | None:
    matched, for_ai = await shop_info.search(turn.access.db, turn.text)
    if for_ai and await _ask_ai(turn):
        try:
            text = await shop_info.answer_with_ai(turn.settings.provider, turn.text, for_ai, turn.language)
        except VoiceError:
            text = None
        if text:
            return Reply(text, "Shop information: " + ", ".join(dict.fromkeys(t for t, _ in for_ai))[:170])
    if matched:
        title, text = matched[0]
        return Reply(text[:500], f"Shop information: {title}"[:200])
    return None


async def _answer(turn: Turn) -> Reply:
    words = tokens(turn.text)
    conversation = turn.conversation
    urgent = urgent_intent(turn.text)  # first, so an order in progress cannot hide it
    if urgent and not (urgent == "person" and conversation.state.get("step") == "name"):
        return _hand_over(turn, urgent)
    if reply := await _order_step(turn, words):
        return reply

    products = list((await turn.access.db.execute(select(Product).where(Product.is_active))).scalars())
    catalogue = Catalogue(products)
    matches, used = catalogue.match(turn.text)
    meaning = understand_simply(turn.text, bool(matches), used)
    if not matches and meaning.intent in ("other", "order"):
        matched_notes, _ = await shop_info.search(turn.access.db, turn.text)
        if meaning.intent == "other" and matched_notes and (reply := await _shop_answer(turn)):
            return reply
        if await _ask_ai(turn):
            try:
                ai = await understand_with_ai(turn.settings.provider, turn.text, [p.name for p in products])
            except VoiceError:
                ai = Understood()
            if ai.intent != "other":
                meaning = ai
            for name in ai.products:
                matches, _ = catalogue.match(name)
                if matches:
                    break

    if meaning.intent in ("emergency", "advice", "person"):
        return _hand_over(turn, meaning.intent)
    if meaning.intent == "info" and not matches and (reply := await _shop_answer(turn)):
        return reply
    if len(matches) > 1:
        conversation.state = {}
        return Reply(turn.say("which", names=", ".join(p.name for p in matches[:4])))
    if matches:
        if meaning.intent == "order":
            state = {"product_id": str(matches[0].id)}
            conversation.state = state | ({"qty": plain(meaning.quantity)} if meaning.quantity else {})
            turn.notes.append(f"Asked about {matches[0].name}.")
            return await _continue_order(turn)
        return await _describe(turn, matches[0], meaning.quantity)
    remembered = conversation.state.get("product_id")
    if meaning.intent == "order":
        if remembered:
            conversation.state = {"product_id": remembered} | (
                {"qty": plain(meaning.quantity)} if meaning.quantity else {}
            )
            return await _continue_order(turn)
        return Reply(turn.say("ask_product"))
    if remembered and (meaning.intent == "product" or not set(words).isdisjoint(FOLLOW_UP)):
        found = await _stock(turn, uuid.UUID(remembered))
        if found:
            return await _describe(turn, found[0], meaning.quantity)
    if meaning.intent in ("greeting", "thanks"):
        return Reply(turn.say(meaning.intent))
    return Reply(turn.say("not_found"))


FOLLOW_UP = frozenset("price cost rate much stock available ధర రేటు ఎంత స్టాక్ ఉందా कीमत भाव दाम कितना कितने स्टॉक".split())


def _hand_over(turn: Turn, intent: str) -> Reply:
    turn.conversation.needs_person = True
    turn.conversation.state = {}
    turn.notes.append(
        {
            "emergency": "Possible emergency: check on this caller now.",
            "advice": "Asked about dosage or use.",
            "person": "Asked to speak to staff.",
        }[intent]
    )
    return Reply(turn.say(intent))


async def respond(turn: Turn) -> Reply:
    """Answer, and save both sides of the conversation."""
    db = turn.access.db
    conversation = turn.conversation
    conversation.language = script_language(turn.text) or conversation.language
    db.add(AgentMessage(conversation_id=conversation.id, role="caller", text=turn.text))
    await db.flush()
    reply = await _answer(turn)
    db.add(AgentMessage(conversation_id=conversation.id, role="agent", text=reply.text, source=reply.source))
    for note in turn.notes:
        if note not in conversation.summary:
            conversation.summary = f"{conversation.summary} {note}".strip()[:2000]
    await db.commit()
    return reply
