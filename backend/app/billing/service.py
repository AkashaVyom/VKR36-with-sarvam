"""Payment rules. Paid amount is always the sum of payment rows, so it cannot drift."""

import uuid
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.inventory.service import next_number
from app.models.tenant.billing import Payment, ShopSettings
from app.models.tenant.commerce import Sale
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess, business_today

Method = Literal["cash", "upi", "card", "bank", "cheque"]
Amount = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]


class PaymentLine(StrictModel):
    method: Method
    amount: Amount
    reference: str | None = Field(default=None, max_length=100)


async def add_payment(
    access: TenantAccess, sale: Sale, line: PaymentLine, idempotency_key: str | None = None
) -> Payment:
    row = Payment(
        id=uuid.uuid4(),
        number=await next_number(access.db, "payment", "RCP"),
        sale_id=sale.id,
        method=line.method,
        amount=line.amount,
        reference=line.reference or None,
        pay_date=await business_today(access.db),
        idempotency_key=idempotency_key,
        created_by=access.ctx.user_id,
    )
    access.db.add(row)
    access.audit("payment_recorded", "payment", row.id, {"sale": sale.number, "amount": str(line.amount)})
    return row


async def undo_payment(access: TenantAccess, payment: Payment) -> Payment:
    row = Payment(
        id=uuid.uuid4(),
        number=await next_number(access.db, "payment", "RCP"),
        sale_id=payment.sale_id,
        method=payment.method,
        amount=-payment.amount,
        reference=f"Reverses {payment.number}",
        pay_date=await business_today(access.db),
        reverses_id=payment.id,
        created_by=access.ctx.user_id,
    )
    access.db.add(row)
    access.audit("payment_reversed", "payment", payment.id, {"number": payment.number})
    return row


async def open_payments(db: AsyncSession, sale_id: uuid.UUID) -> list[Payment]:
    undone = select(Payment.reverses_id).where(Payment.reverses_id.is_not(None))
    rows = await db.execute(
        select(Payment).where(Payment.sale_id == sale_id, Payment.amount > 0, Payment.id.not_in(undone))
    )
    return list(rows.scalars())


async def refund_all(access: TenantAccess, sale: Sale) -> None:
    for payment in await open_payments(access.db, sale.id):
        await undo_payment(access, payment)


async def payments_of(db: AsyncSession, sale_id: uuid.UUID) -> list[dict]:
    rows = list(
        (await db.execute(select(Payment).where(Payment.sale_id == sale_id).order_by(Payment.number))).scalars()
    )
    undone = {p.reverses_id for p in rows}
    fields = ("id", "number", "method", "amount", "reference", "pay_date")
    return [{**{f: getattr(p, f) for f in fields}, "can_reverse": p.amount > 0 and p.id not in undone} for p in rows]


async def paid_by_sale(db: AsyncSession, sale_ids: list[uuid.UUID]) -> dict[uuid.UUID, Decimal]:
    rows = await db.execute(
        select(Payment.sale_id, func.sum(Payment.amount)).where(Payment.sale_id.in_(sale_ids)).group_by(Payment.sale_id)
    )
    return {sale_id: amount for sale_id, amount in rows}


async def get_shop_settings(db: AsyncSession) -> ShopSettings:
    await db.execute(
        pg_insert(ShopSettings)
        .values(id=1, public_enabled=False, public_show_price=True, public_chat=True, public_daily_messages=200)
        .on_conflict_do_nothing()
    )
    return (await db.execute(select(ShopSettings).where(ShopSettings.id == 1))).scalar_one()
