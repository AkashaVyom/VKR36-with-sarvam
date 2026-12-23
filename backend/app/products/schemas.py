"""Product request schemas."""

import uuid
from decimal import Decimal
from typing import Annotated

from pydantic import Field, model_validator

from app.schemas.fields import NonNegativeQty, Price, StrictModel

Code = Annotated[str, Field(min_length=1, max_length=200)]


class ProductFields(StrictModel):
    name: str = Field(min_length=1, max_length=200)
    aliases: str = Field(default="", max_length=1000)
    category: str | None = Field(default=None, max_length=100)
    brand: str | None = Field(default=None, max_length=120)
    unit: str = Field(default="Piece", min_length=1, max_length=32)
    hsn_code: str | None = Field(default=None, max_length=16)
    gst_rate: Decimal | None = Field(default=None, ge=0, le=100, decimal_places=2)
    sale_price: Price = Decimal("0")
    reorder_level: NonNegativeQty = Decimal("0")
    attributes: dict[str, str] = Field(default_factory=dict, max_length=30)


class ProductCreate(ProductFields):
    sku: str = Field(min_length=1, max_length=64)
    track_batches: bool = True
    track_expiry: bool = True
    code: Code | None = None

    @model_validator(mode="after")
    def expiry_needs_batches(self):
        if self.track_expiry and not self.track_batches:
            raise ValueError("Expiry tracking needs batch tracking.")
        return self


class ProductUpdate(ProductFields):
    is_active: bool = True


class CodeCreate(StrictModel):
    code: Code


class LabelCreate(StrictModel):
    batch_id: uuid.UUID | None = None


class ImportRequest(StrictModel):
    filename: str = Field(min_length=1, max_length=200)
    content_base64: str = Field(min_length=1, max_length=2_900_000)
    dry_run: bool = True
