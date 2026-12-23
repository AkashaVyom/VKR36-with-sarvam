"""Product catalogue and barcode lookup."""

import secrets
import uuid
from datetime import date

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.inventory.service import batch_status, stock_subquery
from app.models.tenant.commerce import Batch, Product, ProductCode

PRODUCT_FIELDS = (
    "sku", "name", "aliases", "category", "brand", "unit", "hsn_code", "gst_rate", "sale_price",
    "reorder_level", "track_batches", "track_expiry", "attributes", "is_active",
)  # fmt: skip


def like(term: str) -> str:
    escaped = term.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def product_out(product: Product, sellable=0, on_hand=0, next_expiry=None) -> dict:
    sellable = sellable or 0
    return {
        "id": product.id,
        **{f: getattr(product, f) for f in PRODUCT_FIELDS},
        "stock": sellable,
        "on_hand": on_hand or 0,
        "next_expiry": next_expiry,
        "low_stock": product.is_active and sellable <= product.reorder_level,
    }


def batch_out(batch: Batch, today: date) -> dict:
    return {
        "id": batch.id,
        "product_id": batch.product_id,
        "batch_no": batch.batch_no,
        "expiry_date": batch.expiry_date,
        "qty_on_hand": batch.qty_on_hand,
        "cost_price": batch.cost_price,
        "status": batch_status(batch, today),
    }


async def list_products(
    db: AsyncSession, today: date, *, q: str = "", archived: bool = False, limit: int = 500, offset: int = 0
) -> tuple[list[dict], int]:
    stock = stock_subquery(today)
    where = [Product.is_active.is_(not archived)]
    if q.strip():
        pattern = like(q)
        coded = select(ProductCode.product_id).where(ProductCode.code == q.strip())
        where.append(
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
                Product.aliases.ilike(pattern),
                Product.brand.ilike(pattern),
                Product.id.in_(coded),
            )
        )
    total = (await db.execute(select(func.count(Product.id)).where(*where))).scalar_one()
    rows = await db.execute(
        select(Product, stock.c.sellable, stock.c.on_hand, stock.c.next_expiry)
        .outerjoin(stock, stock.c.product_id == Product.id)
        .where(*where)
        .order_by(func.lower(Product.name), Product.id)
        .limit(limit)
        .offset(offset)
    )
    return [product_out(*row) for row in rows], total


async def get_product(db: AsyncSession, product_id: uuid.UUID) -> Product:
    product = await db.get(Product, product_id)
    if product is None:
        raise NotFoundError("Product not found.", code="PRODUCT_NOT_FOUND")
    return product


async def product_detail(db: AsyncSession, product_id: uuid.UUID, today: date) -> dict:
    stock = stock_subquery(today)
    row = (
        await db.execute(
            select(Product, stock.c.sellable, stock.c.on_hand, stock.c.next_expiry)
            .outerjoin(stock, stock.c.product_id == Product.id)
            .where(Product.id == product_id)
        )
    ).first()
    if row is None:
        raise NotFoundError("Product not found.", code="PRODUCT_NOT_FOUND")
    batches = await db.execute(
        select(Batch).where(Batch.product_id == product_id).order_by(Batch.expiry_date.asc().nulls_last())
    )
    codes = await db.execute(
        select(ProductCode).where(ProductCode.product_id == product_id).order_by(ProductCode.created_at)
    )
    return {
        **product_out(*row),
        "batches": [batch_out(b, today) for b in batches.scalars()],
        "codes": [{"id": c.id, "code": c.code, "kind": c.kind, "batch_id": c.batch_id} for c in codes.scalars()],
    }


async def add_code(
    db: AsyncSession, product_id: uuid.UUID, code: str, kind: str = "barcode", batch_id: uuid.UUID | None = None
) -> ProductCode:
    row = ProductCode(product_id=product_id, code=code.strip(), kind=kind, batch_id=batch_id)
    db.add(row)
    try:
        await db.flush()
    except IntegrityError as exc:
        raise ConflictError("This code is already linked to a product.", code="CODE_IN_USE") from exc
    return row


async def get_or_create_label(db: AsyncSession, product_id: uuid.UUID, batch_id: uuid.UUID | None) -> ProductCode:
    await get_product(db, product_id)
    if batch_id is not None:
        batch = await db.get(Batch, batch_id)
        if batch is None or batch.product_id != product_id:
            raise NotFoundError("Batch not found.", code="BATCH_NOT_FOUND")
    existing = (
        await db.execute(
            select(ProductCode)
            .where(
                ProductCode.product_id == product_id,
                ProductCode.kind == "label",
                ProductCode.batch_id == batch_id if batch_id else ProductCode.batch_id.is_(None),
            )
            .limit(1)
        )
    ).scalar_one_or_none()
    return existing or await add_code(db, product_id, f"VK{secrets.token_hex(6).upper()}", "label", batch_id)


async def resolve_codes(db: AsyncSession, codes: set[str], today: date) -> dict[str, dict]:
    """Map scanned codes to active products. A code may also be the product's SKU."""
    if not codes:
        return {}
    stock = stock_subquery(today)
    columns = (Product, stock.c.sellable, stock.c.on_hand, stock.c.next_expiry)
    found: dict[str, dict] = {}
    by_sku = await db.execute(
        select(*columns)
        .outerjoin(stock, stock.c.product_id == Product.id)
        .where(Product.sku.in_({c.upper() for c in codes}), Product.is_active)
    )
    skus = {row[0].sku: row for row in by_sku}
    for code in codes:
        if code.upper() in skus:
            found[code] = {"product": product_out(*skus[code.upper()]), "batch": None}
    by_code = await db.execute(
        select(ProductCode.code, Batch, *columns)
        .join(Product, Product.id == ProductCode.product_id)
        .outerjoin(Batch, Batch.id == ProductCode.batch_id)
        .outerjoin(stock, stock.c.product_id == Product.id)
        .where(ProductCode.code.in_(codes), Product.is_active)
    )
    for code, batch, *rest in by_code:
        found[code] = {"product": product_out(*rest), "batch": batch_out(batch, today) if batch else None}
    return found
