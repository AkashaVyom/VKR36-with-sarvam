"""Sales API. Saving a sale removes stock, earliest expiry first."""

import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, Depends, Query, status
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.billing import service as billing
from app.core.exceptions import ConflictError, NotFoundError
from app.inventory.service import allocate, load_products, lock_batches, move_stock, next_number
from app.models.tenant.commerce import Customer, Sale, SaleItem
from app.schemas.documents import CENT, IDEMPOTENCY, ReverseRequest, document_out, header_out
from app.schemas.fields import PositiveQty, Price, StrictModel
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access

router = APIRouter(prefix="/tenants/{tenant_code}/sales", tags=["Sales"])


class SaleLine(StrictModel):
    product_id: uuid.UUID
    qty: PositiveQty
    unit_price: Price
    batch_id: uuid.UUID | None = None


class SaleCreate(StrictModel):
    customer_id: uuid.UUID | None = None
    note: str | None = Field(default=None, max_length=300)
    idempotency_key: str = IDEMPOTENCY
    items: list[SaleLine] = Field(min_length=1, max_length=300)
    discount: Price = Decimal("0")
    payments: list[billing.PaymentLine] = Field(default_factory=list, max_length=6)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_sale(body: SaleCreate, access: TenantAccess = Depends(tenant_access("orders.create"))) -> dict:
    if done := await _existing(access, body.idempotency_key):
        return done
    db = access.db
    customer = await db.get(Customer, body.customer_id) if body.customer_id else None
    if body.customer_id and (customer is None or not customer.is_active):
        raise NotFoundError("Customer not found.", code="CUSTOMER_NOT_FOUND")
    products = await load_products(db, [i.product_id for i in body.items])
    today = await business_today(db)
    number = await next_number(db, "sale", "SAL")
    batches = await lock_batches(db, products)
    items = []
    # Lines naming a batch go first, so automatic picking cannot use up stock someone chose by hand.
    for line in sorted(body.items, key=lambda i: i.batch_id is None):
        for batch, qty in allocate(batches, products[line.product_id], line.batch_id, line.qty, today):
            move_stock(db, batch, -qty, kind="sale", actor=access.ctx.user_id, reference=number)
            items.append(
                SaleItem(
                    line_no=len(items) + 1,
                    product_id=line.product_id,
                    batch_id=batch.id,
                    qty=qty,
                    unit_price=line.unit_price,
                    line_total=(qty * line.unit_price).quantize(CENT, ROUND_HALF_UP),
                )
            )
    subtotal = sum((i.line_total for i in items), Decimal("0"))
    total = subtotal - body.discount
    if total < 0:
        raise ConflictError("The discount is more than the bill.", code="DISCOUNT_TOO_LARGE")
    paid = sum((p.amount for p in body.payments), Decimal("0"))
    if paid > total:
        raise ConflictError(f"Payments are more than the bill total of {total}.", code="PAYMENT_TOO_LARGE")
    if paid < total and customer is None:
        raise ConflictError("Choose a customer to leave part of the bill unpaid.", code="CREDIT_NEEDS_CUSTOMER")
    doc = Sale(
        id=uuid.uuid4(),
        number=number,
        doc_date=today,
        customer_id=customer.id if customer else None,
        note=body.note or None,
        discount=body.discount,
        total=total,
        idempotency_key=body.idempotency_key,
        created_by=access.ctx.user_id,
        items=items,
    )
    db.add(doc)
    await db.flush()
    for payment in body.payments:
        await billing.add_payment(access, doc, payment)
    access.audit("sale_posted", "sale", doc.id, {"number": number, "total": str(doc.total)})
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if done := await _existing(access, body.idempotency_key):
            return done
        raise
    return ok({"sale": await sale_out(db, doc, customer.name if customer else None)})


async def sale_out(db: AsyncSession, doc: Sale, party_name: str | None) -> dict:
    payments = await billing.payments_of(db, doc.id)
    paid = sum((p["amount"] for p in payments), Decimal("0"))
    return {
        **await document_out(db, doc, party_name),
        "subtotal": doc.total + doc.discount,
        "discount": doc.discount,
        "paid": paid,
        "due": doc.total - paid if doc.status == "posted" else Decimal("0"),
        "payments": payments,
    }


async def _party_name(access: TenantAccess, party_id: uuid.UUID | None) -> str | None:
    if party_id is None:
        return None
    return (await access.db.execute(select(Customer.name).where(Customer.id == party_id))).scalar_one()


async def _find(access: TenantAccess, doc_id: uuid.UUID, *, lock: bool = False) -> Sale:
    stmt = select(Sale).where(Sale.id == doc_id)
    doc = (await access.db.execute(stmt.with_for_update() if lock else stmt)).scalar_one_or_none()
    if doc is None:
        raise NotFoundError("Sale not found.")
    return doc


async def _existing(access: TenantAccess, key: str) -> dict | None:
    """A repeated save (double click, lost connection) returns the first result instead of moving stock twice."""
    doc = (await access.db.execute(select(Sale).where(Sale.idempotency_key == key))).scalar_one_or_none()
    if doc is None:
        return None
    return ok({"sale": await sale_out(access.db, doc, await _party_name(access, doc.customer_id))})


@router.get("")
async def list_sales(
    limit: int = Query(default=200, ge=1, le=500),
    access: TenantAccess = Depends(tenant_access("orders.read")),
) -> dict:
    rows = await access.db.execute(
        select(Sale, Customer.name)
        .outerjoin(Customer, Customer.id == Sale.customer_id)
        .order_by(Sale.created_at.desc())
        .limit(limit)
    )
    docs = rows.all()
    paid = await billing.paid_by_sale(access.db, [doc.id for doc, _ in docs])
    return ok({"sales": [{**header_out(doc, name), "paid": paid.get(doc.id, 0)} for doc, name in docs]})


@router.get("/{doc_id}")
async def get_sale(doc_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("orders.read"))) -> dict:
    doc = await _find(access, doc_id)
    return ok({"sale": await sale_out(access.db, doc, await _party_name(access, doc.customer_id))})


@router.post("/{doc_id}/reverse")
async def reverse_sale(
    doc_id: uuid.UUID, body: ReverseRequest, access: TenantAccess = Depends(tenant_access("orders.cancel"))
) -> dict:
    """Undo with opposite stock movements. The original record is kept."""
    doc = await _find(access, doc_id, lock=True)
    if doc.status != "posted":
        raise ConflictError("This sale has already been reversed.", code="ALREADY_REVERSED")
    batches = {b.id: b for b in await lock_batches(access.db, [i.product_id for i in doc.items])}
    for item in doc.items:
        move_stock(
            access.db,
            batches[item.batch_id],
            item.qty,
            kind="sale_reversal",
            actor=access.ctx.user_id,
            reference=doc.number,
            note=body.reason,
        )
    await billing.refund_all(access, doc)
    doc.status = "reversed"
    doc.reversed_at = datetime.now(UTC)
    doc.reversal_reason = body.reason
    access.audit("sale_reversed", "sale", doc.id, {"number": doc.number, "reason": body.reason})
    await access.db.commit()
    return ok({"sale": await sale_out(access.db, doc, await _party_name(access, doc.customer_id))})
