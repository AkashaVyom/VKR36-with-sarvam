"""Stock overview, history, corrections and alerts."""

import uuid
from datetime import timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from pydantic import Field
from sqlalchemy import func, select

from app.core.exceptions import NotFoundError
from app.inventory.service import lock_batches, move_stock, stock_subquery
from app.models.tenant.commerce import Batch, Product, Sale, StockMovement
from app.products.service import batch_out, product_out
from app.schemas.fields import NonNegativeQty, StrictModel
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access

router = APIRouter(prefix="/tenants/{tenant_code}/inventory", tags=["Inventory"])


class AdjustmentRequest(StrictModel):
    batch_id: uuid.UUID
    counted_qty: NonNegativeQty
    reason: str = Field(min_length=3, max_length=300)


@router.get("/batches")
async def list_batches(
    include_empty: bool = False, access: TenantAccess = Depends(tenant_access("inventory.read"))
) -> dict:
    today = await business_today(access.db)
    stmt = select(Batch, Product.name, Product.sku, Product.unit).join(Product, Product.id == Batch.product_id)
    if not include_empty:
        stmt = stmt.where(Batch.qty_on_hand > 0)
    rows = await access.db.execute(stmt.order_by(Batch.expiry_date.asc().nulls_last(), Product.name).limit(2000))
    return ok({"batches": [{**batch_out(b, today), "product_name": n, "sku": s, "unit": u} for b, n, s, u in rows]})


@router.get("/movements")
async def list_movements(
    product_id: uuid.UUID | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    access: TenantAccess = Depends(tenant_access("inventory.read")),
) -> dict:
    stmt = (
        select(StockMovement, Product.name, Product.unit, Batch.batch_no)
        .join(Product, Product.id == StockMovement.product_id)
        .join(Batch, Batch.id == StockMovement.batch_id)
    )
    if product_id:
        stmt = stmt.where(StockMovement.product_id == product_id)
    rows = await access.db.execute(stmt.order_by(StockMovement.created_at.desc()).limit(limit))
    return ok(
        {
            "movements": [
                {
                    "id": m.id, "product_name": name, "unit": unit, "batch_no": batch_no, "qty": m.qty,
                    "kind": m.kind, "reference": m.reference, "note": m.note, "created_at": m.created_at,
                }
                for m, name, unit, batch_no in rows
            ]
        }
    )  # fmt: skip


@router.post("/adjustments")
async def adjust_stock(
    body: AdjustmentRequest, access: TenantAccess = Depends(tenant_access("inventory.adjust"))
) -> dict:
    """Set a batch to the quantity physically counted, keeping the difference in history."""
    found = await access.db.get(Batch, body.batch_id)
    if found is None:
        raise NotFoundError("Batch not found.", code="BATCH_NOT_FOUND")
    batch = next(b for b in await lock_batches(access.db, [found.product_id]) if b.id == body.batch_id)
    difference = body.counted_qty - batch.qty_on_hand
    if difference:
        move_stock(access.db, batch, difference, kind="adjustment", actor=access.ctx.user_id, note=body.reason)
        access.audit("stock_adjusted", "batch", batch.id, {"difference": str(difference), "reason": body.reason})
    await access.db.commit()
    return ok({"batch": batch_out(batch, await business_today(access.db)), "difference": difference})


@router.get("/alerts")
async def stock_alerts(
    days: int = Query(default=60, ge=1, le=365), access: TenantAccess = Depends(tenant_access("inventory.read"))
) -> dict:
    today = await business_today(access.db)
    stock = stock_subquery(today)
    low = await access.db.execute(
        select(Product, stock.c.sellable, stock.c.on_hand, stock.c.next_expiry)
        .outerjoin(stock, stock.c.product_id == Product.id)
        .where(Product.is_active, func.coalesce(stock.c.sellable, 0) <= Product.reorder_level)
        .order_by(func.coalesce(stock.c.sellable, 0), Product.name)
        .limit(200)
    )
    expiring = await access.db.execute(
        select(Batch, Product.name, Product.unit)
        .join(Product, Product.id == Batch.product_id)
        .where(Batch.qty_on_hand > 0, Batch.expiry_date <= today + timedelta(days=days))
        .order_by(Batch.expiry_date)
        .limit(200)
    )
    return ok(
        {
            "low_stock": [product_out(*row) for row in low],
            "expiring": [{**batch_out(b, today), "product_name": n, "unit": u} for b, n, u in expiring],
        }
    )


@router.get("/summary")
async def summary(access: TenantAccess = Depends(tenant_access("orders.read"))) -> dict:
    """Dashboard figures. Sales are posted sales, before GST, returns excluded."""
    today = await business_today(access.db)

    async def sales_since(start) -> tuple[int, Decimal]:
        row = await access.db.execute(
            select(func.count(Sale.id), func.coalesce(func.sum(Sale.total), 0)).where(
                Sale.status == "posted", Sale.doc_date >= start, Sale.doc_date <= today
            )
        )
        return row.one()

    day_count, day_total = await sales_since(today)
    month_count, month_total = await sales_since(today.replace(day=1))
    products = (await access.db.execute(select(func.count(Product.id)).where(Product.is_active))).scalar_one()
    return ok(
        {
            "date": today,
            "today_sales": day_total,
            "today_count": day_count,
            "month_sales": month_total,
            "month_count": month_count,
            "products": products,
        }
    )
