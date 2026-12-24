"""Tenant models for customer payments and shop settings."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, Integer, Numeric, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import TenantBase
from app.models.tenant.models import utcnow


class Payment(TenantBase):
    """Money received for a sale. A refund or correction is a new row with a negative amount."""

    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("amount <> 0", name="amount_not_zero"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    number: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    sale_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("sales.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    method: Mapped[str] = mapped_column(String(16), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(100))
    pay_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    reverses_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("payments.id", ondelete="RESTRICT"), unique=True
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(80), unique=True)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ShopSettings(TenantBase):
    """The public page is off until the business switches it on."""

    __tablename__ = "shop_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False, default=1)
    upi_id: Mapped[str | None] = mapped_column(String(100))
    public_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    public_show_price: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    public_chat: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    public_daily_messages: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
