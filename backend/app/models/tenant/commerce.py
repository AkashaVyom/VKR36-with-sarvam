"""Tenant commerce models: products, stock, trading partners, purchases, sales and phone scanning."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import TenantBase
from app.models.tenant.models import utcnow

Money = Numeric(14, 2)
Qty = Numeric(14, 3)


def _pk() -> Mapped[uuid.UUID]:
    return mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)


def _fk(target: str, *, nullable: bool = False) -> Mapped[uuid.UUID]:
    return mapped_column(Uuid(as_uuid=True), ForeignKey(target, ondelete="RESTRICT"), nullable=nullable, index=True)


class Product(TenantBase):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("sale_price >= 0 AND reorder_level >= 0", name="non_negative"),)

    id: Mapped[uuid.UUID] = _pk()
    sku: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    aliases: Mapped[str] = mapped_column(Text, default="", nullable=False)
    category: Mapped[str | None] = mapped_column(String(100))
    brand: Mapped[str | None] = mapped_column(String(120))
    unit: Mapped[str] = mapped_column(String(32), default="Piece", nullable=False)
    hsn_code: Mapped[str | None] = mapped_column(String(16))
    gst_rate: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    sale_price: Mapped[Decimal] = mapped_column(Money, default=Decimal("0"), nullable=False)
    reorder_level: Mapped[Decimal] = mapped_column(Qty, default=Decimal("0"), nullable=False)
    track_batches: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    track_expiry: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    attributes: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class Batch(TenantBase):
    __tablename__ = "batches"
    __table_args__ = (
        UniqueConstraint("product_id", "batch_no", name="uq_batches_product_batch"),
        CheckConstraint("qty_on_hand >= 0", name="stock_not_negative"),
        Index("ix_batches_expiry", "expiry_date"),
    )

    id: Mapped[uuid.UUID] = _pk()
    product_id: Mapped[uuid.UUID] = _fk("products.id")
    batch_no: Mapped[str] = mapped_column(String(80), nullable=False)
    expiry_date: Mapped[date | None] = mapped_column(Date)
    qty_on_hand: Mapped[Decimal] = mapped_column(Qty, default=Decimal("0"), nullable=False)
    cost_price: Mapped[Decimal] = mapped_column(Money, default=Decimal("0"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ProductCode(TenantBase):
    """Manufacturer barcode or VKR36 label. A label may also identify a batch."""

    __tablename__ = "product_codes"

    id: Mapped[uuid.UUID] = _pk()
    product_id: Mapped[uuid.UUID] = _fk("products.id")
    batch_id: Mapped[uuid.UUID | None] = _fk("batches.id", nullable=True)
    code: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class StockMovement(TenantBase):
    """Append-only stock history (a database trigger rejects edits and deletes)."""

    __tablename__ = "stock_movements"
    __table_args__ = (Index("ix_stock_movements_created", "created_at"),)

    id: Mapped[uuid.UUID] = _pk()
    product_id: Mapped[uuid.UUID] = _fk("products.id")
    batch_id: Mapped[uuid.UUID] = _fk("batches.id")
    qty: Mapped[Decimal] = mapped_column(Qty, nullable=False)
    kind: Mapped[str] = mapped_column(String(24), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(64))
    note: Mapped[str | None] = mapped_column(String(300))
    actor_user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class _PartyMixin:
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32))
    gstin: Mapped[str | None] = mapped_column(String(20))
    city: Mapped[str | None] = mapped_column(String(100))
    address: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Customer(_PartyMixin, TenantBase):
    __tablename__ = "customers"


class Supplier(_PartyMixin, TenantBase):
    __tablename__ = "suppliers"


class DocumentCounter(TenantBase):
    __tablename__ = "document_counters"

    name: Mapped[str] = mapped_column(String(32), primary_key=True)
    value: Mapped[int] = mapped_column(BigInteger, nullable=False)


class _DocumentMixin:
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    number: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    doc_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(16), default="posted", nullable=False)
    total: Mapped[Decimal] = mapped_column(Money, nullable=False)
    note: Mapped[str | None] = mapped_column(String(300))
    idempotency_key: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    reversed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reversal_reason: Mapped[str | None] = mapped_column(String(300))


class Purchase(_DocumentMixin, TenantBase):
    __tablename__ = "purchases"

    supplier_id: Mapped[uuid.UUID] = _fk("suppliers.id")
    supplier_invoice_no: Mapped[str | None] = mapped_column(String(64))
    items: Mapped[list["PurchaseItem"]] = relationship(lazy="selectin", order_by="PurchaseItem.line_no")


class PurchaseItem(TenantBase):
    __tablename__ = "purchase_items"

    id: Mapped[uuid.UUID] = _pk()
    purchase_id: Mapped[uuid.UUID] = _fk("purchases.id")
    line_no: Mapped[int] = mapped_column(nullable=False)
    product_id: Mapped[uuid.UUID] = _fk("products.id")
    batch_id: Mapped[uuid.UUID] = _fk("batches.id")
    qty: Mapped[Decimal] = mapped_column(Qty, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Money, nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Money, nullable=False)


class Sale(_DocumentMixin, TenantBase):
    __tablename__ = "sales"

    customer_id: Mapped[uuid.UUID | None] = _fk("customers.id", nullable=True)
    # `total` is what the customer owes, after this discount.
    discount: Mapped[Decimal] = mapped_column(Money, default=Decimal("0"), server_default="0", nullable=False)
    items: Mapped[list["SaleItem"]] = relationship(lazy="selectin", order_by="SaleItem.line_no")


class SaleItem(TenantBase):
    __tablename__ = "sale_items"

    id: Mapped[uuid.UUID] = _pk()
    sale_id: Mapped[uuid.UUID] = _fk("sales.id")
    line_no: Mapped[int] = mapped_column(nullable=False)
    product_id: Mapped[uuid.UUID] = _fk("products.id")
    batch_id: Mapped[uuid.UUID] = _fk("batches.id")
    qty: Mapped[Decimal] = mapped_column(Qty, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Money, nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Money, nullable=False)


class ScanSession(TenantBase):
    """Links one phone, as a scan-only device, to the staff member's signed-in session."""

    __tablename__ = "scan_sessions"

    id: Mapped[uuid.UUID] = _pk()
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    auth_session_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    device_hash: Mapped[str | None] = mapped_column(String(64))
    pair_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    connected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ScanEvent(TenantBase):
    __tablename__ = "scan_events"
    __table_args__ = (UniqueConstraint("session_id", "client_event_id", name="uq_scan_events_client"),)

    seq: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    session_id: Mapped[uuid.UUID] = _fk("scan_sessions.id")
    client_event_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    code: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
