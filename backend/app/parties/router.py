"""Customers and suppliers share one shape, so they share one set of endpoints."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import Field
from sqlalchemy import func, or_, select

from app.core.exceptions import NotFoundError
from app.models.tenant.commerce import Customer, Supplier
from app.products.service import like
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess, ok, tenant_access

FIELDS = ("id", "name", "phone", "gstin", "city", "address", "is_active", "created_at")


class PartyBody(StrictModel):
    name: str = Field(min_length=1, max_length=200)
    phone: str | None = Field(default=None, max_length=32, pattern=r"^$|^\+?[0-9 \-]{7,20}$")
    gstin: str | None = Field(default=None, pattern=r"^$|^[0-9]{2}[A-Za-z0-9]{13}$")
    city: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=1000)
    is_active: bool = True

    def values(self) -> dict:
        data = {k: (v or None) if k != "is_active" else v for k, v in self.model_dump().items()}
        if data["gstin"]:
            data["gstin"] = data["gstin"].upper()
        return data


def _out(row) -> dict:
    return {f: getattr(row, f) for f in FIELDS}


def _party_router(path: str, singular: str, model) -> APIRouter:
    router = APIRouter(prefix=f"/tenants/{{tenant_code}}/{path}", tags=[path.title()])

    @router.get("", name=f"list_{path}")
    async def list_parties(
        q: str = Query(default="", max_length=200),
        access: TenantAccess = Depends(tenant_access(f"{path}.read")),
    ) -> dict:
        stmt = select(model).where(model.is_active)
        if q.strip():
            pattern = like(q)
            stmt = stmt.where(or_(model.name.ilike(pattern), model.phone.ilike(pattern), model.city.ilike(pattern)))
        rows = (await access.db.execute(stmt.order_by(func.lower(model.name)).limit(2000))).scalars()
        return ok({path: [_out(r) for r in rows]})

    @router.post("", status_code=status.HTTP_201_CREATED, name=f"create_{singular}")
    async def create_party(body: PartyBody, access: TenantAccess = Depends(tenant_access(f"{path}.manage"))) -> dict:
        row = model(id=uuid.uuid4(), **body.values())
        access.db.add(row)
        access.audit(f"{singular}_created", singular, row.id, {"name": row.name})
        await access.db.commit()
        return ok({singular: _out(row)})

    @router.put("/{party_id}", name=f"update_{singular}")
    async def update_party(
        party_id: uuid.UUID, body: PartyBody, access: TenantAccess = Depends(tenant_access(f"{path}.manage"))
    ) -> dict:
        row = await access.db.get(model, party_id)
        if row is None:
            raise NotFoundError(f"{singular.title()} not found.")
        for key, value in body.values().items():
            setattr(row, key, value)
        access.audit(f"{singular}_updated", singular, row.id)
        await access.db.commit()
        return ok({singular: _out(row)})

    return router


router = APIRouter()
router.include_router(_party_router("customers", "customer", Customer))
router.include_router(_party_router("suppliers", "supplier", Supplier))
