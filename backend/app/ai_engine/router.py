"""AI agent API: talk to the agent, review order requests, and manage shop information."""

import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, status
from pydantic import Field
from sqlalchemy import func, select

from app.ai_engine import turns
from app.ai_engine.agent import get_agent_settings
from app.ai_engine.turns import Language, StartBody, TextBody, VoiceBody
from app.core.config import get_settings
from app.core.exceptions import ConflictError, NotFoundError
from app.models.tenant.agent import AgentConversation, AgentMessage, AgentSettings, AgentUsage, OrderRequest, ShopNote
from app.models.tenant.commerce import Customer, Product
from app.sales.router import SaleCreate, SaleLine, create_sale
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access
from app.voice_engine import gemini, provider, sarvam

router = APIRouter(prefix="/tenants/{tenant_code}/agent", tags=["AI Agent"])


class NoteBody(StrictModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20_000)


class SettingsBody(StrictModel):
    language: Language
    share_quantity: bool
    voice: Literal["priya", "neha", "kavya", "ritu", "shubh", "rahul", "aditya", "vijay"]
    daily_limit: int = Field(ge=0, le=10_000)
    provider: Literal["auto", "gemini", "sarvam"] = "auto"


def _limit(settings: AgentSettings) -> int:
    return min(settings.daily_limit, get_settings().SARVAM_DAILY_LIMIT_PER_BUSINESS)


@router.get("/status")
async def agent_status(access: TenantAccess = Depends(tenant_access("ai.chat"))) -> dict:
    settings = await get_agent_settings(access)
    today = await business_today(access.db)
    used = (await access.db.execute(select(AgentUsage.calls).where(AgentUsage.day == today))).scalar_one_or_none()
    pending = await access.db.execute(select(func.count(OrderRequest.id)).where(OrderRequest.status == "pending"))
    await access.db.commit()
    return ok(
        {
            "voice_ready": provider.is_ready(settings.provider),
            "gemini_key": gemini.is_ready(),
            "sarvam_key": sarvam.is_ready(),
            "used_today": used or 0,
            "limit_today": _limit(settings),
            "pending_requests": pending.scalar_one(),
            "settings": {k: getattr(settings, k) for k in SettingsBody.model_fields},
        }
    )


@router.put("/settings")
async def update_settings(
    body: SettingsBody, access: TenantAccess = Depends(tenant_access("ai.settings.manage"))
) -> dict:
    settings = await get_agent_settings(access)
    for key, value in body.model_dump().items():
        setattr(settings, key, value)
    access.audit("agent_settings_updated", "agent_settings", 1, body.model_dump())
    await access.db.commit()
    return ok({"settings": body.model_dump()})


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
async def start_conversation(body: StartBody, access: TenantAccess = Depends(tenant_access("ai.chat"))) -> dict:
    return ok(await turns.start(access, await get_agent_settings(access), body.language))


@router.post("/conversations/{conversation_id}/text")
async def send_text(
    conversation_id: uuid.UUID, body: TextBody, access: TenantAccess = Depends(tenant_access("ai.chat"))
) -> dict:
    return ok(await turns.text(access, await get_agent_settings(access), conversation_id, body))


@router.post("/conversations/{conversation_id}/voice")
async def send_voice(
    conversation_id: uuid.UUID, body: VoiceBody, access: TenantAccess = Depends(tenant_access("ai.chat"))
) -> dict:
    return ok(await turns.voice(access, await get_agent_settings(access), conversation_id, body))


@router.get("/conversations")
async def list_conversations(access: TenantAccess = Depends(tenant_access("ai.chat"))) -> dict:
    rows = (
        await access.db.execute(select(AgentConversation).order_by(AgentConversation.created_at.desc()).limit(200))
    ).scalars()
    fields = ("id", "channel", "language", "needs_person", "summary", "created_at")
    return ok({"conversations": [{f: getattr(r, f) for f in fields} for r in rows]})


@router.get("/conversations/{conversation_id}")
async def get_conversation(
    conversation_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("ai.chat"))
) -> dict:
    rows = await access.db.execute(
        select(AgentMessage).where(AgentMessage.conversation_id == conversation_id).order_by(AgentMessage.seq)
    )
    fields = ("seq", "role", "text", "source", "created_at")
    return ok({"messages": [{f: getattr(m, f) for f in fields} for m in rows.scalars()]})


@router.post("/conversations/{conversation_id}/handled")
async def mark_handled(conversation_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("ai.chat"))) -> dict:
    row = await turns.find(access, conversation_id)
    row.needs_person = False
    access.audit("agent_conversation_handled", "agent_conversation", row.id)
    await access.db.commit()
    return ok({"id": row.id})


@router.get("/order-requests")
async def list_requests(access: TenantAccess = Depends(tenant_access("orders.read"))) -> dict:
    rows = await access.db.execute(
        select(OrderRequest, Product.name, Product.unit, Product.sale_price)
        .join(Product, Product.id == OrderRequest.product_id)
        .order_by(OrderRequest.created_at.desc())
        .limit(200)
    )
    fields = (
        "id", "number", "qty", "quoted_price", "caller_name", "caller_phone", "status", "sale_number", "created_at",
    )  # fmt: skip
    return ok(
        {
            "requests": [
                {**{f: getattr(r, f) for f in fields}, "product_name": n, "unit": u, "current_price": p}
                for r, n, u, p in rows
            ]
        }
    )


async def _pending(access: TenantAccess, request_id: uuid.UUID) -> OrderRequest:
    row = (
        await access.db.execute(select(OrderRequest).where(OrderRequest.id == request_id).with_for_update())
    ).scalar_one_or_none()
    if row is None:
        raise NotFoundError("Order request not found.")
    if row.status != "pending":
        raise ConflictError("This request has already been decided.", code="ALREADY_DECIDED")
    row.decided_by = access.ctx.user_id
    row.decided_at = datetime.now(UTC)
    return row


@router.post("/order-requests/{request_id}/approve")
async def approve_request(
    request_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("orders.approve"))
) -> dict:
    """Turn the request into a sale. The sale, stock change and approval are saved together."""
    request = await _pending(access, request_id)
    if request.quoted_price <= 0:
        raise ConflictError("Set a sale price for this product first.", code="PRICE_MISSING")
    customer = (
        await access.db.execute(
            select(Customer).where(Customer.phone == request.caller_phone, Customer.is_active).limit(1)
        )
    ).scalar_one_or_none()
    if customer is None:
        customer = Customer(id=uuid.uuid4(), name=request.caller_name, phone=request.caller_phone)
        access.db.add(customer)
    request.status = "approved"
    access.audit("order_request_approved", "order_request", request.id, {"number": request.number})
    await access.db.flush()
    line = SaleLine(product_id=request.product_id, qty=request.qty, unit_price=request.quoted_price)
    result = await create_sale(
        SaleCreate(
            customer_id=customer.id,
            note=f"From order request {request.number}",
            idempotency_key=f"request-{request.id}",
            items=[line],
        ),
        access,
    )
    request.sale_number = result["data"]["sale"]["number"]
    await access.db.commit()
    return result


@router.post("/order-requests/{request_id}/reject")
async def reject_request(
    request_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("orders.approve"))
) -> dict:
    request = await _pending(access, request_id)
    request.status = "rejected"
    access.audit("order_request_rejected", "order_request", request.id, {"number": request.number})
    await access.db.commit()
    return ok({"id": request.id, "status": request.status})


@router.get("/notes")
async def list_notes(access: TenantAccess = Depends(tenant_access("ai.chat"))) -> dict:
    rows = (await access.db.execute(select(ShopNote).order_by(ShopNote.title))).scalars()
    return ok({"notes": [{f: getattr(n, f) for f in ("id", "title", "content", "updated_at")} for n in rows]})


@router.post("/notes", status_code=status.HTTP_201_CREATED)
async def add_note(body: NoteBody, access: TenantAccess = Depends(tenant_access("ai.settings.manage"))) -> dict:
    if (await access.db.execute(select(func.count(ShopNote.id)))).scalar_one() >= 200:
        raise ConflictError("Keep at most 200 notes.", code="TOO_MANY_NOTES")
    note = ShopNote(id=uuid.uuid4(), **body.model_dump())
    access.db.add(note)
    access.audit("shop_note_added", "shop_note", note.id, {"title": note.title})
    await access.db.commit()
    return ok({"id": note.id})


async def _note(access: TenantAccess, note_id: uuid.UUID) -> ShopNote:
    note = await access.db.get(ShopNote, note_id)
    if note is None:
        raise NotFoundError("Note not found.")
    return note


@router.put("/notes/{note_id}")
async def update_note(
    note_id: uuid.UUID, body: NoteBody, access: TenantAccess = Depends(tenant_access("ai.settings.manage"))
) -> dict:
    note = await _note(access, note_id)
    note.title, note.content = body.title, body.content
    access.audit("shop_note_updated", "shop_note", note.id, {"title": note.title})
    await access.db.commit()
    return ok({"id": note.id})


@router.delete("/notes/{note_id}")
async def delete_note(note_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("ai.settings.manage"))) -> dict:
    note = await _note(access, note_id)
    access.audit("shop_note_deleted", "shop_note", note.id, {"title": note.title})
    await access.db.delete(note)
    await access.db.commit()
    return ok({"id": note_id})
