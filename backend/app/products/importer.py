"""Import a first stock list from Excel or CSV. All rows are saved together, or none are."""

import base64
import binascii
import csv
import io
import uuid
import zipfile
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ValidationFailure
from app.inventory.service import move_stock, receive_batch
from app.models.tenant.commerce import Batch, Product, ProductCode
from app.products.schemas import ProductCreate

MAX_ROWS = 5000
MAX_UNCOMPRESSED = 60_000_000
COLUMNS = {
    "sku": "sku", "product name": "name", "local names": "aliases", "brand": "brand", "category": "category",
    "unit": "unit", "sale price": "sale_price", "reorder level": "reorder_level", "hsn code": "hsn_code",
    "gst %": "gst_rate", "barcode": "code", "quantity": "qty", "batch no": "batch_no", "expiry date": "expiry",
    "cost price": "cost",
}  # fmt: skip
STOCK_KEYS = ("qty", "batch_no", "expiry", "cost")
DATE_FORMATS = ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d.%m.%Y")


def _text(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))  # Excel stores long barcodes as numbers
    return str(value).strip()


def read_rows(filename: str, content_base64: str) -> list[tuple[int, dict]]:
    try:
        raw = base64.b64decode(content_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationFailure("The file could not be read.", code="IMPORT_UNREADABLE") from exc
    if filename.lower().endswith(".csv"):
        try:
            table = list(csv.reader(io.StringIO(raw.decode("utf-8-sig"))))
        except (UnicodeDecodeError, csv.Error) as exc:
            raise ValidationFailure("Save the CSV as UTF-8 and try again.", code="IMPORT_UNREADABLE") from exc
    elif filename.lower().endswith(".xlsx"):
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as archive:
                if sum(i.file_size for i in archive.infolist()) > MAX_UNCOMPRESSED:
                    raise ValidationFailure("The Excel file is too large.", code="IMPORT_TOO_LARGE")
            book = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
            table = [list(r) for r in book.worksheets[0].iter_rows(values_only=True, max_row=MAX_ROWS + 2)]
            book.close()
        except (zipfile.BadZipFile, InvalidFileException, KeyError, IndexError, ValueError) as exc:
            raise ValidationFailure("The Excel file could not be read.", code="IMPORT_UNREADABLE") from exc
    else:
        raise ValidationFailure("Use an .xlsx or .csv file.", code="IMPORT_UNSUPPORTED")
    if not table:
        raise ValidationFailure("The file is empty.", code="IMPORT_EMPTY")
    headers = [COLUMNS.get(_text(h).lower()) for h in table[0]]
    missing = [label for label, key in (("SKU", "sku"), ("Product Name", "name")) if key not in headers]
    if missing:
        raise ValidationFailure(f"Missing column: {', '.join(missing)}.", code="IMPORT_COLUMNS")
    rows = []
    for number, cells in enumerate(table[1:], start=2):
        if any(_text(c) for c in cells):
            rows.append((number, {k: v for k, v in zip(headers, cells, strict=False) if k}))
    if not rows:
        raise ValidationFailure("The file has no product rows.", code="IMPORT_EMPTY")
    if len(rows) > MAX_ROWS:
        raise ValidationFailure(f"Import at most {MAX_ROWS} rows at a time.", code="IMPORT_TOO_LARGE")
    return rows


def _number(value: object, label: str, places: int) -> Decimal:
    text = _text(value).replace(",", "")
    try:
        number = Decimal(text or "0")
        if not number.is_finite() or number < 0 or number >= Decimal("1e11"):
            raise InvalidOperation
        return number.quantize(Decimal(1).scaleb(-places))
    except InvalidOperation as exc:
        raise ValueError(f"{label} must be a number of 0 or more") from exc


def _date(value: object) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = _text(value)
    if not text:
        return None
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError("Expiry Date must look like 31-12-2027")


async def import_stock(
    db: AsyncSession, rows: list[tuple[int, dict]], *, actor: uuid.UUID, batches_default: bool
) -> dict:
    """Validate and apply every row in the open transaction. The caller commits or rolls back."""
    skus = {_text(r.get("sku")).upper() for _, r in rows}
    products = {p.sku: p for p in (await db.execute(select(Product).where(Product.sku.in_(skus)))).scalars()}
    batches = {
        (b.product_id, b.batch_no)
        for b in (
            await db.execute(select(Batch).where(Batch.product_id.in_([p.id for p in products.values()])))
        ).scalars()
    }
    barcodes = {_text(r.get("code")) for _, r in rows} - {""}
    codes = {
        c.code: c.product_id
        for c in (await db.execute(select(ProductCode).where(ProductCode.code.in_(barcodes)))).scalars()
    }
    errors: list[dict] = []
    new_products = new_batches = 0
    for number, row in rows:
        try:
            sku = _text(row.get("sku")).upper()
            batch_no = _text(row.get("batch_no")).upper()
            expiry = _date(row.get("expiry"))
            qty = _number(row.get("qty"), "Quantity", 3)
            cost = _number(row.get("cost"), "Cost Price", 2)
            product = products.get(sku)
            if product is None:
                fields = {k: _text(v) for k, v in row.items() if k not in STOCK_KEYS and _text(v)}
                fields["sale_price"] = _number(row.get("sale_price"), "Sale Price", 2)
                fields["reorder_level"] = _number(row.get("reorder_level"), "Reorder Level", 3)
                tracked = batches_default or bool(batch_no or expiry)
                valid = ProductCreate(
                    **{**fields, "sku": sku},
                    track_batches=tracked,
                    track_expiry=batches_default or bool(expiry),
                )
                product = Product(id=uuid.uuid4(), **valid.model_dump(exclude={"code"}), is_active=True)
                db.add(product)
                products[sku] = product
                new_products += 1
            elif not product.is_active:
                raise ValueError(f"{sku} is archived")
            code = _text(row.get("code"))
            if code:
                if codes.get(code, product.id) != product.id:
                    raise ValueError(f"Barcode {code} belongs to another product")
                if code not in codes:
                    db.add(ProductCode(product_id=product.id, code=code[:200], kind="barcode"))
                    codes[code] = product.id
            if qty > 0:
                key = (product.id, batch_no if product.track_batches else "-")
                if key in batches:
                    raise ValueError("This batch is already in stock; use a stock adjustment instead")
                await db.flush()
                batch = await receive_batch(db, product, batch_no=batch_no, expiry_date=expiry, qty=qty, cost=cost)
                move_stock(db, batch, qty, kind="opening", actor=actor, reference="IMPORT")
                batches.add(key)
                new_batches += 1
        except ValidationError as exc:
            first = exc.errors()[0]
            field = str(first["loc"][-1]).replace("_", " ") if first["loc"] else "row"
            errors.append({"row": number, "message": f"{field}: {first['msg']}"})
        except (ValueError, ValidationFailure) as exc:
            errors.append({"row": number, "message": str(exc)})
    return {
        "rows": len(rows),
        "new_products": new_products,
        "stock_entries": new_batches,
        "errors": errors[:100],
        "error_count": len(errors),
    }
