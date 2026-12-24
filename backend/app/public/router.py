"""Public shop page: product availability and the agent, without sign-in.

It answers only for a business that switched the page on. It never returns quantities, costs,
batches, SKUs, customers or order lists.
"""

import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import datetime, time
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai_engine import turns
from app.ai_engine.agent import get_agent_settings, shop_name
from app.ai_engine.turns import StartBody, TextBody, VoiceBody
from app.billing.service import get_shop_settings
from app.core.exceptions import NotFoundError, TenantResolutionError, Vkr36Error
from app.database.connection_manager import tenant_connection_manager
from app.database.registry import resolve_active_tenant_db
from app.database.session import get_master_session
from app.models.tenant.agent import AgentConversation, AgentMessage
from app.models.tenant.billing import ShopSettings
from app.models.tenant.models import BusinessProfile
from app.products.service import list_products
from app.public.limits import limit
from app.tenancy.access import TenantAccess, business_today, ok
from app.voice_engine import provider

router = APIRouter(prefix="/public/shops/{shop_code}", tags=["Public Shop Page"])

CHANNEL = "public"
MESSAGES_PER_CONVERSATION = 40
ORDER_REQUESTS = 3


@dataclass(frozen=True)
class Visitor:
    """Stands in for a signed-in user. It has no permissions."""

    user_id: uuid.UUID = uuid.UUID(int=0)


@dataclass(frozen=True)
class PublicShop:
    access: TenantAccess
    settings: ShopSettings


async def public_shop(
    shop_code: str, request: Request, master: AsyncSession = Depends(get_master_session)
) -> AsyncIterator[PublicShop]:
    limit(request, "public", 90)
    missing = NotFoundError("This shop page is not available.", code="SHOP_NOT_FOUND")
    try:
        config = await resolve_active_tenant_db(master, shop_code[:32])
    except TenantResolutionError as exc:
        raise missing from exc
    await master.rollback()  # give the shared connection back before any slow AI request
    factory = await tenant_connection_manager.get_session_factory(config)
    async with factory() as db:
        settings = await get_shop_settings(db)
        await db.commit()
        if not settings.public_enabled:
            raise missing
        yield PublicShop(TenantAccess(ctx=Visitor(), db=db), settings)  # type: ignore[arg-type]


async def _check_chat(shop: PublicShop, request: Request, conversation_id: uuid.UUID | None = None) -> None:
    if not shop.settings.public_chat:
        raise NotFoundError("The assistant is not available.", code="CHAT_OFF")
    limit(request, "chat", 12)
    db = shop.access.db
    timezone = (await db.execute(select(BusinessProfile.timezone).limit(1))).scalar_one_or_none()
    zone = ZoneInfo(timezone or "Asia/Kolkata")
    midnight = datetime.combine(await business_today(db), time.min, zone)
    counted = (
        select(func.count(AgentMessage.seq))
        .join(AgentConversation, AgentConversation.id == AgentMessage.conversation_id)
        .where(AgentConversation.channel == CHANNEL)
    )
    # Greetings are counted too, so opening many empty conversations is also limited.
    today = (await db.execute(counted.where(AgentMessage.created_at >= midnight))).scalar_one()
    here = 0
    if conversation_id:
        here = (await db.execute(counted.where(AgentMessage.conversation_id == conversation_id))).scalar_one()
    if today >= shop.settings.public_daily_messages * 2 or here >= MESSAGES_PER_CONVERSATION * 2:
        raise Vkr36Error(
            "The assistant has reached its limit. Please call the shop.",
            code="PUBLIC_LIMIT_REACHED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )


@router.get("")
async def shop_page(shop: PublicShop = Depends(public_shop)) -> dict:
    db = shop.access.db
    profile = (await db.execute(select(BusinessProfile).limit(1))).scalar_one()
    agent = await get_agent_settings(shop.access)
    await db.commit()
    return ok(
        {
            "name": await shop_name(shop.access),
            "phone": profile.business_phone,
            "address": profile.address_line,
            "language": agent.language,
            "show_price": shop.settings.public_show_price,
            "chat": shop.settings.public_chat,
            "voice": shop.settings.public_chat and provider.is_ready(agent.provider),
        }
    )


@router.get("/products")
async def search_products(
    q: str = Query(default="", max_length=100),
    offset: int = Query(default=0, ge=0, le=5000),
    shop: PublicShop = Depends(public_shop),
) -> dict:
    db = shop.access.db
    items, total = await list_products(db, await business_today(db), q=q, limit=30, offset=offset)
    show = shop.settings.public_show_price
    return ok(
        {
            "total": total,
            "products": [
                {
                    "id": p["id"],
                    "name": p["name"],
                    "brand": p["brand"],
                    "unit": p["unit"],
                    "available": p["stock"] > 0,
                    "price": p["sale_price"] if show and p["sale_price"] > 0 else None,
                }
                for p in items
            ],
        }
    )


def _public(reply: dict) -> dict:
    return {k: v for k, v in reply.items() if k != "source"}


@router.post("/chat", status_code=status.HTTP_201_CREATED)
async def start_chat(body: StartBody, request: Request, shop: PublicShop = Depends(public_shop)) -> dict:
    await _check_chat(shop, request)
    return ok(await turns.start(shop.access, await get_agent_settings(shop.access), body.language, CHANNEL))


@router.post("/chat/{conversation_id}/text")
async def chat_text(
    conversation_id: uuid.UUID, body: TextBody, request: Request, shop: PublicShop = Depends(public_shop)
) -> dict:
    await _check_chat(shop, request, conversation_id)
    settings = await get_agent_settings(shop.access)
    options = {"channel": CHANNEL, "show_price": shop.settings.public_show_price, "max_requests": ORDER_REQUESTS}
    return ok(_public(await turns.text(shop.access, settings, conversation_id, body, **options)))


@router.post("/chat/{conversation_id}/voice")
async def chat_voice(
    conversation_id: uuid.UUID, body: VoiceBody, request: Request, shop: PublicShop = Depends(public_shop)
) -> dict:
    await _check_chat(shop, request, conversation_id)
    settings = await get_agent_settings(shop.access)
    options = {"channel": CHANNEL, "show_price": shop.settings.public_show_price, "max_requests": ORDER_REQUESTS}
    return ok(_public(await turns.voice(shop.access, settings, conversation_id, body, **options)))
