"""Purchases API. Saving a purchase adds stock."""

import uuid
from datetime import UTC, date, datetime
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, Depends, Query, status
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import ConflictError, NotFoundError, ValidationFailure
from app.inventory.service import load_products, lock_batches, move_stock, next_number, receive_batch
from app.models.tenant.commerce import Purchase, PurchaseItem, Supplier
from app.schemas.documents import CENT, IDEMPOTENCY, ReverseRequest, document_out, header_out
from app.schemas.fields import PositiveQty, Price, StrictModel
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access

router = APIRouter(prefix="/tenants/{tenant_code}/purchases", tags=["Purchases"])


class PurchaseLine(StrictModel):
    product_id: uuid.UUID
    qty: PositiveQty
    unit_price: Price
    batch_no: str | None = Field(default=None, max_length=80)
    expiry_date: date | None = None


class PurchaseCreate(StrictModel):
    supplier_id: uuid.UUID
    supplier_invoice_no: str | None = Field(default=None, max_length=64)
    note: str | None = Field(default=None, max_length=300)
    idempotency_key: str = IDEMPOTENCY
    items: list[PurchaseLine] = Field(min_length=1, max_length=300)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_purchase(
    body: PurchaseCreate, access: TenantAccess = Depends(tenant_access("purchases.create"))
) -> dict:
    if done := await _existing(access, body.idempotency_key):
        return done
    db = access.db
    supplier = await db.get(Supplier, body.supplier_id)
    if supplier is None or not supplier.is_active:
        raise NotFoundError("Supplier not found.", code="SUPPLIER_NOT_FOUND")
    products = await load_products(db, [i.product_id for i in body.items])
    today = await business_today(db)
    number = await next_number(db, "purchase", "PUR")
    await lock_batches(db, products)
    received = []
    for line in body.items:
        product = products[line.product_id]
        if product.track_expiry and line.expiry_date and line.expiry_date < today:
            raise ValidationFailure(f"{product.name} has already expired.", code="ALREADY_EXPIRED")
        batch = await receive_batch(
            db, product, batch_no=line.batch_no, expiry_date=line.expiry_date, qty=line.qty, cost=line.unit_price
        )
        move_stock(db, batch, line.qty, kind="purchase", actor=access.ctx.user_id, reference=number)
        received.append((line, batch))
    items = [
        PurchaseItem(
            line_no=n,
            product_id=line.product_id,
            batch_id=batch.id,
            qty=line.qty,
            unit_price=line.unit_price,
            line_total=(line.qty * line.unit_price).quantize(CENT, ROUND_HALF_UP),
        )
        for n, (line, batch) in enumerate(received, start=1)
    ]
    doc = Purchase(
        id=uuid.uuid4(),
        number=number,
        doc_date=today,
        supplier_id=supplier.id,
        supplier_invoice_no=body.supplier_invoice_no or None,
        note=body.note or None,
        total=sum((i.line_total for i in items), Decimal("0")),
        idempotency_key=body.idempotency_key,
        created_by=access.ctx.user_id,
        items=items,
    )
    db.add(doc)
    access.audit("purchase_posted", "purchase", doc.id, {"number": number, "total": str(doc.total)})
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if done := await _existing(access, body.idempotency_key):
            return done
        raise
    return ok({"purchase": await document_out(db, doc, supplier.name)})


async def _party_name(access: TenantAccess, party_id: uuid.UUID | None) -> str | None:
    if party_id is None:
        return None
    return (await access.db.execute(select(Supplier.name).where(Supplier.id == party_id))).scalar_one()


async def _find(access: TenantAccess, doc_id: uuid.UUID, *, lock: bool = False) -> Purchase:
    stmt = select(Purchase).where(Purchase.id == doc_id)
    doc = (await access.db.execute(stmt.with_for_update() if lock else stmt)).scalar_one_or_none()
    if doc is None:
        raise NotFoundError("Purchase not found.")
    return doc


async def _existing(access: TenantAccess, key: str) -> dict | None:
    """A repeated save (double click, lost connection) returns the first result instead of moving stock twice."""
    doc = (await access.db.execute(select(Purchase).where(Purchase.idempotency_key == key))).scalar_one_or_none()
    return (
        ok({"purchase": await document_out(access.db, doc, await _party_name(access, doc.supplier_id))})
        if doc
        else None
    )


@router.get("")
async def list_purchases(
    limit: int = Query(default=200, ge=1, le=500),
    access: TenantAccess = Depends(tenant_access("purchases.read")),
) -> dict:
    rows = await access.db.execute(
        select(Purchase, Supplier.name)
        .join(Supplier, Supplier.id == Purchase.supplier_id)
        .order_by(Purchase.created_at.desc())
        .limit(limit)
    )
    return ok({"purchases": [header_out(doc, name) for doc, name in rows]})


@router.get("/{doc_id}")
async def get_purchase(doc_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("purchases.read"))) -> dict:
    doc = await _find(access, doc_id)
    return ok({"purchase": await document_out(access.db, doc, await _party_name(access, doc.supplier_id))})


@router.post("/{doc_id}/reverse")
async def reverse_purchase(
    doc_id: uuid.UUID, body: ReverseRequest, access: TenantAccess = Depends(tenant_access("purchases.reverse"))
) -> dict:
    """Undo with opposite stock movements. The original record is kept."""
    doc = await _find(access, doc_id, lock=True)
    if doc.status != "posted":
        raise ConflictError("This purchase has already been reversed.", code="ALREADY_REVERSED")
    batches = {b.id: b for b in await lock_batches(access.db, [i.product_id for i in doc.items])}
    for item in doc.items:
        move_stock(
            access.db,
            batches[item.batch_id],
            -item.qty,
            kind="purchase_reversal",
            actor=access.ctx.user_id,
            reference=doc.number,
            note=body.reason,
        )
    doc.status = "reversed"
    doc.reversed_at = datetime.now(UTC)
    doc.reversal_reason = body.reason
    access.audit("purchase_reversed", "purchase", doc.id, {"number": doc.number, "reason": body.reason})
    await access.db.commit()
    return ok({"purchase": await document_out(access.db, doc, await _party_name(access, doc.supplier_id))})
