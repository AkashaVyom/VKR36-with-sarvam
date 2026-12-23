"""Product catalogue API."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import ConflictError, NotFoundError
from app.models.tenant.commerce import Product
from app.models.tenant.models import BusinessProfile
from app.products import service
from app.products.importer import import_stock, read_rows
from app.products.schemas import CodeCreate, ImportRequest, LabelCreate, ProductCreate, ProductUpdate
from app.tenancy.access import TenantAccess, business_today, ok, tenant_access

router = APIRouter(prefix="/tenants/{tenant_code}/products", tags=["Products"])


@router.get("")
async def list_products(
    q: str = Query(default="", max_length=200),
    archived: bool = False,
    limit: int = Query(default=500, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    access: TenantAccess = Depends(tenant_access("products.read")),
) -> dict:
    today = await business_today(access.db)
    items, total = await service.list_products(access.db, today, q=q, archived=archived, limit=limit, offset=offset)
    return ok({"products": items, "total": total})


@router.get("/lookup")
async def lookup_code(
    code: str = Query(min_length=1, max_length=200),
    access: TenantAccess = Depends(tenant_access("products.read")),
) -> dict:
    code = code.strip()
    found = await service.resolve_codes(access.db, {code}, await business_today(access.db))
    if code not in found:
        raise NotFoundError("No product is linked to this code.", code="CODE_NOT_LINKED")
    return ok(found[code])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_product(body: ProductCreate, access: TenantAccess = Depends(tenant_access("products.create"))) -> dict:
    product = Product(id=uuid.uuid4(), **{**body.model_dump(exclude={"code"}), "sku": body.sku.upper()})
    access.db.add(product)
    try:
        await access.db.flush()
    except IntegrityError as exc:
        raise ConflictError(f"SKU {body.sku.upper()} already exists.", code="SKU_IN_USE") from exc
    if body.code:
        await service.add_code(access.db, product.id, body.code)
    access.audit("product_created", "product", product.id, {"sku": product.sku})
    await access.db.commit()
    return ok({"product": await service.product_detail(access.db, product.id, await business_today(access.db))})


@router.post("/import")
async def import_products(
    body: ImportRequest, access: TenantAccess = Depends(tenant_access("inventory.adjust"))
) -> dict:
    if "products.create" not in access.ctx.permissions:
        raise NotFoundError("Import is not available for your role.")
    profile = (await access.db.execute(BusinessProfile.__table__.select().limit(1))).mappings().first()
    retail = bool(profile) and profile["industry_code"].upper() == "RETAIL"
    rows = read_rows(body.filename, body.content_base64)
    result = await import_stock(access.db, rows, actor=access.ctx.user_id, batches_default=not retail)
    saved = not body.dry_run and not result["error_count"]
    if saved:
        access.audit("stock_imported", "product", "bulk", {"file": body.filename, "rows": result["rows"]})
        await access.db.commit()
    else:
        await access.db.rollback()
    return ok({**result, "saved": saved})


@router.get("/{product_id}")
async def get_product(product_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("products.read"))) -> dict:
    return ok({"product": await service.product_detail(access.db, product_id, await business_today(access.db))})


@router.put("/{product_id}")
async def update_product(
    product_id: uuid.UUID, body: ProductUpdate, access: TenantAccess = Depends(tenant_access("products.update"))
) -> dict:
    product = await service.get_product(access.db, product_id)
    if product.is_active and not body.is_active and "products.archive" not in access.ctx.permissions:
        raise ConflictError("Your role cannot archive products.", code="ARCHIVE_NOT_ALLOWED")
    old_price = product.sale_price
    for key, value in body.model_dump().items():
        setattr(product, key, value)
    access.audit(
        "product_updated",
        "product",
        product.id,
        {"old_price": str(old_price), "new_price": str(body.sale_price), "is_active": body.is_active},
    )
    await access.db.commit()
    return ok({"product": await service.product_detail(access.db, product.id, await business_today(access.db))})


@router.post("/{product_id}/codes", status_code=status.HTTP_201_CREATED)
async def link_code(
    product_id: uuid.UUID, body: CodeCreate, access: TenantAccess = Depends(tenant_access("products.update"))
) -> dict:
    await service.get_product(access.db, product_id)
    row = await service.add_code(access.db, product_id, body.code)
    access.audit("product_code_linked", "product", product_id, {"code": row.code})
    await access.db.commit()
    return ok({"code": row.code, "kind": row.kind})


@router.post("/{product_id}/labels")
async def create_label(
    product_id: uuid.UUID, body: LabelCreate, access: TenantAccess = Depends(tenant_access("products.update"))
) -> dict:
    row = await service.get_or_create_label(access.db, product_id, body.batch_id)
    await access.db.commit()
    return ok({"code": row.code})
