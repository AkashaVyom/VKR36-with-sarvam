"""Laptop endpoints (signed-in staff) and phone endpoints (scan-only device)."""

import uuid

from fastapi import APIRouter, Depends, Header, Query, status
from pydantic import Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_master_session
from app.scanner import service
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess, ok, tenant_access

router = APIRouter(tags=["Phone Scanner"])
SESSIONS = "/tenants/{tenant_code}/scanner/sessions"


class ScanBody(StrictModel):
    code: str = Field(min_length=1, max_length=200)
    client_event_id: uuid.UUID


@router.post(SESSIONS, status_code=status.HTTP_201_CREATED)
async def create_scan_session(access: TenantAccess = Depends(tenant_access("products.read"))) -> dict:
    return ok(await service.create_session(access))


@router.get(SESSIONS + "/{session_id}/events")
async def poll_scan_events(
    session_id: uuid.UUID,
    after: int = Query(default=0, ge=0),
    access: TenantAccess = Depends(tenant_access("products.read")),
) -> dict:
    return ok(await service.read_events(access, session_id, after))


@router.delete(SESSIONS + "/{session_id}")
async def close_scan_session(
    session_id: uuid.UUID, access: TenantAccess = Depends(tenant_access("products.read"))
) -> dict:
    await service.close_session(access, session_id)
    return ok({"status": "closed"})


@router.post("/scanner/pair")
async def pair_phone(
    x_scanner_link: str = Header(max_length=200), master: AsyncSession = Depends(get_master_session)
) -> dict:
    async with service.PhoneLink(master, x_scanner_link) as link:
        return ok({"device_secret": await link.pair(), "expires_at": link.row.expires_at})


@router.post("/scanner/scan")
async def submit_scan(
    body: ScanBody,
    x_scanner_link: str = Header(max_length=200),
    x_scanner_device: str = Header(max_length=100),
    master: AsyncSession = Depends(get_master_session),
) -> dict:
    async with service.PhoneLink(master, x_scanner_link) as link:
        link.require_device(x_scanner_device)
        return ok(await link.scan(body.code, body.client_event_id))


@router.post("/scanner/disconnect")
async def disconnect_phone(
    x_scanner_link: str = Header(max_length=200),
    x_scanner_device: str = Header(max_length=100),
    master: AsyncSession = Depends(get_master_session),
) -> dict:
    async with service.PhoneLink(master, x_scanner_link) as link:
        link.require_device(x_scanner_device)
        await link.disconnect()
        return ok({"status": "closed"})
