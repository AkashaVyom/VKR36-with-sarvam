"""Shared pieces of purchase and sale documents."""

from decimal import Decimal

from pydantic import Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.tenant.commerce import Batch, Product
from app.schemas.fields import StrictModel

CENT = Decimal("0.01")
IDEMPOTENCY = Field(min_length=8, max_length=80)


class ReverseRequest(StrictModel):
    reason: str = Field(min_length=3, max_length=300)


async def document_out(db: AsyncSession, doc, party_name: str | None) -> dict:
    ids = [i.batch_id for i in doc.items]
    rows = await db.execute(
        select(Batch.id, Batch.batch_no, Batch.expiry_date, Product.name, Product.unit)
        .join(Product, Product.id == Batch.product_id)
        .where(Batch.id.in_(ids))
    )
    info = {r.id: r for r in rows}
    return {
        **header_out(doc, party_name),
        "items": [
            {
                "product_id": i.product_id,
                "product_name": info[i.batch_id].name,
                "unit": info[i.batch_id].unit,
                "batch_no": info[i.batch_id].batch_no,
                "expiry_date": info[i.batch_id].expiry_date,
                "qty": i.qty,
                "unit_price": i.unit_price,
                "line_total": i.line_total,
            }
            for i in doc.items
        ],
    }


def header_out(doc, party_name: str | None) -> dict:
    return {
        "id": doc.id,
        "number": doc.number,
        "doc_date": doc.doc_date,
        "status": doc.status,
        "total": doc.total,
        "note": doc.note,
        "party_name": party_name,
        "line_count": len(doc.items),
        "created_at": doc.created_at,
        "reversal_reason": doc.reversal_reason,
    }
