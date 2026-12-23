"""Stock rules. Every quantity change goes through `move_stock`, which also writes history."""

import uuid
from collections.abc import Iterable
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError, ValidationFailure
from app.models.tenant.commerce import Batch, DocumentCounter, Product, StockMovement

UNBATCHED = "-"
CENT = Decimal("0.01")


async def load_products(db: AsyncSession, ids: Iterable[uuid.UUID], *, active_only: bool = True) -> dict:
    wanted = set(ids)
    rows = (await db.execute(select(Product).where(Product.id.in_(wanted)))).scalars().all()
    found = {p.id: p for p in rows if p.is_active or not active_only}
    if wanted - found.keys():
        raise NotFoundError("One or more products were not found or are archived.", code="PRODUCT_NOT_FOUND")
    return found


async def lock_batches(db: AsyncSession, product_ids: Iterable[uuid.UUID]) -> list[Batch]:
    """Lock all batches of the products in one fixed order so concurrent sales cannot deadlock or oversell."""
    stmt = (
        select(Batch)
        .where(Batch.product_id.in_(set(product_ids)))
        .order_by(Batch.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    return list((await db.execute(stmt)).scalars().all())


async def receive_batch(
    db: AsyncSession,
    product: Product,
    *,
    batch_no: str | None,
    expiry_date: date | None,
    qty: Decimal,
    cost: Decimal,
) -> Batch:
    """Find or create the batch being received. Quantity is added separately by `move_stock`."""
    number = (batch_no or "").strip().upper()
    if product.track_batches and not number:
        raise ValidationFailure(f"Batch number is required for {product.name}.", code="BATCH_REQUIRED")
    if product.track_expiry and expiry_date is None:
        raise ValidationFailure(f"Expiry date is required for {product.name}.", code="EXPIRY_REQUIRED")
    number = number if product.track_batches else UNBATCHED
    await db.execute(
        pg_insert(Batch)
        .values(id=uuid.uuid4(), product_id=product.id, batch_no=number, expiry_date=expiry_date, cost_price=cost)
        .on_conflict_do_nothing(constraint="uq_batches_product_batch")
    )
    batch = (
        await db.execute(
            select(Batch)
            .where(Batch.product_id == product.id, Batch.batch_no == number)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    ).scalar_one()
    if product.track_expiry and batch.expiry_date != expiry_date:
        raise ConflictError(
            f"Batch {number} of {product.name} is already recorded with expiry {batch.expiry_date}.",
            code="BATCH_EXPIRY_MISMATCH",
        )
    held = batch.qty_on_hand
    batch.cost_price = ((held * batch.cost_price + qty * cost) / (held + qty)).quantize(CENT)
    return batch


def move_stock(
    db: AsyncSession,
    batch: Batch,
    qty: Decimal,
    *,
    kind: str,
    actor: uuid.UUID,
    reference: str | None = None,
    note: str | None = None,
) -> None:
    """Change a locked batch and record the movement."""
    if batch.qty_on_hand + qty < 0:
        raise ConflictError(
            f"Not enough stock in batch {batch.batch_no}: {batch.qty_on_hand.normalize():f} available.",
            code="INSUFFICIENT_STOCK",
        )
    batch.qty_on_hand += qty
    db.add(
        StockMovement(
            product_id=batch.product_id,
            batch_id=batch.id,
            qty=qty,
            kind=kind,
            actor_user_id=actor,
            reference=reference,
            note=note,
        )
    )


def allocate(batches: list[Batch], product: Product, batch_id: uuid.UUID | None, qty: Decimal, today: date):
    """Choose batches for a sale: the requested one, or earliest expiry first. Expired stock is never sold."""
    candidates = [b for b in batches if b.product_id == product.id and b.qty_on_hand > 0]
    if batch_id is not None:
        candidates = [b for b in batches if b.product_id == product.id and b.id == batch_id]
        if not candidates:
            raise NotFoundError(f"Batch not found for {product.name}.", code="BATCH_NOT_FOUND")
        if candidates[0].expiry_date and candidates[0].expiry_date < today:
            raise ConflictError(
                f"Batch {candidates[0].batch_no} of {product.name} has expired and cannot be sold.",
                code="BATCH_EXPIRED",
            )
    sellable = [b for b in candidates if b.expiry_date is None or b.expiry_date >= today]
    sellable.sort(key=lambda b: (b.expiry_date or date.max, b.created_at))
    available = sum((b.qty_on_hand for b in sellable), Decimal("0"))
    if available < qty:
        raise ConflictError(
            f"Not enough stock for {product.name}: {available.normalize():f} {product.unit} available.",
            code="INSUFFICIENT_STOCK",
        )
    picked, remaining = [], qty
    for batch in sellable:
        take = min(batch.qty_on_hand, remaining)
        if take > 0:
            picked.append((batch, take))
            remaining -= take
        if remaining <= 0:
            break
    return picked


async def next_number(db: AsyncSession, name: str, prefix: str) -> str:
    stmt = (
        pg_insert(DocumentCounter)
        .values(name=name, value=1)
        .on_conflict_do_update(index_elements=["name"], set_={"value": DocumentCounter.value + 1})
        .returning(DocumentCounter.value)
    )
    return f"{prefix}-{(await db.execute(stmt)).scalar_one():05d}"


def stock_subquery(today: date):
    """Per-product totals. `sellable` leaves out expired batches."""
    sellable = func.sum(Batch.qty_on_hand).filter(or_(Batch.expiry_date.is_(None), Batch.expiry_date >= today))
    return (
        select(
            Batch.product_id,
            func.coalesce(sellable, 0).label("sellable"),
            func.sum(Batch.qty_on_hand).label("on_hand"),
            func.min(Batch.expiry_date).filter(Batch.qty_on_hand > 0).label("next_expiry"),
        )
        .group_by(Batch.product_id)
        .subquery()
    )


def batch_status(batch: Batch, today: date, days: int = 60) -> str:
    if batch.expiry_date is None:
        return "ok"
    if batch.expiry_date < today:
        return "expired"
    return "expiring" if batch.expiry_date <= today + timedelta(days=days) else "ok"
