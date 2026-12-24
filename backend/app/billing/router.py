"""Payments, customer dues, daily collection and shop settings."""

import uuid
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, status
from pydantic import Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.billing import service
from app.billing.service import PaymentLine, get_shop_settings
from app.core.exceptions import ConflictError, NotFoundError
from app.models.tenant.billing import Payment
from app.models.tenant.commerce import Customer, Sale
from app.models.tenant.models import BusinessProfile
from app.schemas.documents import IDEMPOTENCY
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access

router = APIRouter(prefix="/tenants/{tenant_code}/billing", tags=["Billing"])

SHOP_FIELDS = ("upi_id", "public_enabled", "public_show_price", "public_chat", "public_daily_messages")


class PaymentCreate(PaymentLine):
    sale_id: uuid.UUID
    idempotency_key: str = IDEMPOTENCY


class ShopSettingsBody(StrictModel):
    upi_id: str | None = Field(default=None, max_length=100, pattern=r"^$|^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,32}$")
    public_enabled: bool
    public_show_price: bool
    public_chat: bool
    public_daily_messages: int = Field(ge=0, le=5000)


async def _locked_sale(access: TenantAccess, sale_id: uuid.UUID) -> Sale:
    stmt = select(Sale).where(Sale.id == sale_id).with_for_update()
    sale = (await access.db.execute(stmt)).scalar_one_or_none()
    if sale is None:
        raise NotFoundError("Sale not found.")
    if sale.status != "posted":
        raise ConflictError("This sale has been reversed.", code="SALE_REVERSED")
    return sale


@router.post("/payments", status_code=status.HTTP_201_CREATED)
async def record_payment(body: PaymentCreate, access: TenantAccess = Depends(tenant_access("payments.record"))) -> dict:
    """Collect money that is still due on a sale."""
    sale = await _locked_sale(access, body.sale_id)
    # Checked after the lock, so a repeated click finds the first payment instead of adding another.
    repeated = await access.db.execute(select(Payment).where(Payment.idempotency_key == body.idempotency_key))
    if done := repeated.scalar_one_or_none():
        return ok({"number": done.number})
    due = sale.total - (await service.paid_by_sale(access.db, [sale.id])).get(sale.id, Decimal("0"))
    if body.amount > due:
        raise ConflictError(f"Only {due} is due on {sale.number}.", code="PAYMENT_TOO_LARGE")
    line = PaymentLine(method=body.method, amount=body.amount, reference=body.reference)
    row = await service.add_payment(access, sale, line, body.idempotency_key)
    await access.db.commit()
    return ok({"number": row.number})


@router.post("/payments/{payment_id}/reverse")
async def reverse_payment(
    payment_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("payments.record"))
) -> dict:
    """Undo a payment entered by mistake. Both entries stay in the history."""
    payment = await access.db.get(Payment, payment_id)
    if payment is None:
        raise NotFoundError("Payment not found.")
    sale = await _locked_sale(access, payment.sale_id)
    if payment.id not in {p.id for p in await service.open_payments(access.db, sale.id)}:
        raise ConflictError("This payment has already been reversed.", code="ALREADY_REVERSED")
    if sale.customer_id is None:
        raise ConflictError(
            "A walk-in bill must stay fully paid. Reverse the whole sale instead.", code="CREDIT_NEEDS_CUSTOMER"
        )
    row = await service.undo_payment(access, payment)
    try:
        await access.db.commit()
    except IntegrityError as exc:
        raise ConflictError("This payment has already been reversed.", code="ALREADY_REVERSED") from exc
    return ok({"number": row.number})


@router.get("/payments")
async def list_payments(access: TenantAccess = Depends(tenant_access("payments.read"))) -> dict:
    rows = await access.db.execute(
        select(Payment, Sale.number, Customer.name)
        .join(Sale, Sale.id == Payment.sale_id)
        .outerjoin(Customer, Customer.id == Sale.customer_id)
        .order_by(Payment.created_at.desc(), Payment.number.desc())
        .limit(500)
    )
    fields = ("id", "number", "method", "amount", "reference", "pay_date", "sale_id")
    return ok(
        {
            "payments": [
                {**{f: getattr(p, f) for f in fields}, "sale_number": number, "party_name": name}
                for p, number, name in rows
            ]
        }
    )


@router.get("/dues")
async def list_dues(access: TenantAccess = Depends(tenant_access("ledger.read"))) -> dict:
    """Saved sales that are not fully paid, oldest first."""
    paid = select(Payment.sale_id, func.sum(Payment.amount).label("paid")).group_by(Payment.sale_id).subquery()
    due = Sale.total - func.coalesce(paid.c.paid, 0)
    rows = await access.db.execute(
        select(Sale.id, Sale.number, Sale.doc_date, Sale.total, due.label("due"), Customer.name, Customer.phone)
        .outerjoin(paid, paid.c.sale_id == Sale.id)
        .outerjoin(Customer, Customer.id == Sale.customer_id)
        .where(Sale.status == "posted", due > 0)
        .order_by(Sale.doc_date, Sale.number)
        .limit(1000)
    )
    return ok({"dues": [dict(r._mapping) for r in rows]})


@router.get("/collection")
async def daily_collection(
    day: date | None = None, access: TenantAccess = Depends(tenant_access("payments.read"))
) -> dict:
    """Money received on one day by method. Refunds made that day are subtracted."""
    day = day or await business_today(access.db)
    rows = await access.db.execute(
        select(Payment.method, func.sum(Payment.amount)).where(Payment.pay_date == day).group_by(Payment.method)
    )
    by_method = {method: amount for method, amount in rows}
    return ok({"day": day, "methods": by_method, "total": sum(by_method.values(), Decimal("0"))})


@router.get("/shop")
async def shop_details(access: TenantAccess = Depends(tenant_access("orders.read"))) -> dict:
    """Shop details printed on bills, and the public page settings."""
    settings = await get_shop_settings(access.db)
    profile = (await access.db.execute(select(BusinessProfile).limit(1))).scalar_one()
    await access.db.commit()
    return ok(
        {
            "name": profile.display_name or profile.legal_name,
            "phone": profile.business_phone,
            "address": profile.address_line,
            **{f: getattr(settings, f) for f in SHOP_FIELDS},
        }
    )


@router.put("/shop")
async def update_shop(
    body: ShopSettingsBody, access: TenantAccess = Depends(tenant_access("business.settings.manage"))
) -> dict:
    settings = await get_shop_settings(access.db)
    data = {**body.model_dump(), "upi_id": body.upi_id or None}
    for key, value in data.items():
        setattr(settings, key, value)
    access.audit("shop_settings_updated", "shop_settings", 1, data)
    await access.db.commit()
    return ok(data)
