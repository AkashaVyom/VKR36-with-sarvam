"""Phone-as-scanner sessions.

The QR code holds a signed link token. The first phone to open it receives a device secret and
the link stops working for any other phone. A paired phone can submit codes and nothing else.
"""

import base64
import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import ConflictError, NotFoundError, Vkr36Error
from app.database.connection_manager import tenant_connection_manager
from app.database.registry import resolve_active_tenant_db
from app.models.master.models import AuthSession, Tenant, TenantMembership
from app.models.tenant.commerce import ScanEvent, ScanSession
from app.products.service import resolve_codes
from app.tenancy.access import TenantAccess, business_today

PAIR_WINDOW = timedelta(minutes=5)
SESSION_LENGTH = timedelta(hours=8)
MAX_EVENTS = 5000


class ScannerLinkError(Vkr36Error):
    def __init__(self, message: str = "This scanner link is no longer valid. Create a new one on the laptop.") -> None:
        super().__init__(message, code="SCANNER_LINK_INVALID", status_code=status.HTTP_401_UNAUTHORIZED)


def _sign(payload: str) -> str:
    key = hashlib.sha256(b"vkr36-scanner-link:" + get_settings().AUTH_JWT_SECRET.encode()).digest()
    digest = hmac.new(key, payload.encode(), hashlib.sha256).digest()[:18]
    return base64.urlsafe_b64encode(digest).decode()


def make_link_token(tenant_code: str, session_id: uuid.UUID) -> str:
    payload = f"{tenant_code}.{session_id.hex}"
    return f"{payload}.{_sign(payload)}"


def read_link_token(token: str) -> tuple[str, uuid.UUID]:
    try:
        payload, signature = token.rsplit(".", 1)
        tenant_code, session_hex = payload.rsplit(".", 1)
        if not hmac.compare_digest(signature.encode(), _sign(payload).encode()):
            raise ValueError
        return tenant_code, uuid.UUID(hex=session_hex)
    except ValueError as exc:
        raise ScannerLinkError() from exc


def _hash(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


async def create_session(access: TenantAccess) -> dict:
    now = datetime.now(UTC)
    # One live phone link per signed-in laptop session.
    await access.db.execute(
        update(ScanSession)
        .where(ScanSession.auth_session_id == access.ctx.session_id, ScanSession.closed_at.is_(None))
        .values(closed_at=now)
    )
    row = ScanSession(
        id=uuid.uuid4(),
        created_by=access.ctx.user_id,
        auth_session_id=access.ctx.session_id,
        pair_expires_at=now + PAIR_WINDOW,
        expires_at=now + SESSION_LENGTH,
    )
    access.db.add(row)
    access.audit("scanner_link_created", "scan_session", row.id)
    await access.db.commit()
    return {
        "id": row.id,
        "token": make_link_token(access.ctx.tenant_code, row.id),
        "pair_expires_at": row.pair_expires_at,
        "status": "waiting",
    }


def session_status(row: ScanSession, now: datetime) -> str:
    if row.closed_at or row.expires_at <= now:
        return "closed"
    if row.device_hash:
        return "connected"
    return "waiting" if row.pair_expires_at > now else "closed"


async def own_session(access: TenantAccess, session_id: uuid.UUID) -> ScanSession:
    row = await access.db.get(ScanSession, session_id)
    if row is None or row.created_by != access.ctx.user_id:
        raise NotFoundError("Scanner session not found.")
    return row


async def read_events(access: TenantAccess, session_id: uuid.UUID, after: int) -> dict:
    row = await own_session(access, session_id)
    events = list(
        (
            await access.db.execute(
                select(ScanEvent)
                .where(ScanEvent.session_id == session_id, ScanEvent.seq > after)
                .order_by(ScanEvent.seq)
                .limit(100)
            )
        ).scalars()
    )
    found = {}
    if events:
        found = await resolve_codes(access.db, {e.code for e in events}, await business_today(access.db))
    return {
        "status": session_status(row, datetime.now(UTC)),
        "last_seen_at": row.last_seen_at,
        "events": [{"seq": e.seq, "code": e.code, "match": found.get(e.code)} for e in events],
    }


async def close_session(access: TenantAccess, session_id: uuid.UUID) -> None:
    row = await own_session(access, session_id)
    if row.closed_at is None:
        row.closed_at = datetime.now(UTC)
        await access.db.commit()


class PhoneLink:
    """An open tenant session for a phone request, checked against the staff member's sign-in."""

    def __init__(self, master: AsyncSession, token: str) -> None:
        self._master = master
        self._tenant_code, self._session_id = read_link_token(token)

    async def __aenter__(self) -> "PhoneLink":
        config = await resolve_active_tenant_db(self._master, self._tenant_code)
        factory = await tenant_connection_manager.get_session_factory(config)
        self.db = factory()
        try:
            self.row = await self._load()
        except BaseException:
            await self.db.close()
            raise
        return self

    async def __aexit__(self, *_exc) -> None:
        await self.db.close()

    async def _load(self) -> ScanSession:
        now = datetime.now(UTC)
        stmt = select(ScanSession).where(ScanSession.id == self._session_id).with_for_update()
        row = (await self.db.execute(stmt)).scalar_one_or_none()
        if row is None or session_status(row, now) == "closed":
            raise ScannerLinkError()
        # Signing out on the laptop, or losing access to the business, disconnects the phone.
        live = await self._master.execute(
            select(AuthSession.id)
            .join(TenantMembership, TenantMembership.user_id == AuthSession.user_id)
            .join(Tenant, Tenant.id == TenantMembership.tenant_id)
            .where(
                AuthSession.id == row.auth_session_id,
                AuthSession.revoked_at.is_(None),
                AuthSession.expires_at > now,
                Tenant.tenant_code == self._tenant_code,
                TenantMembership.is_active,
            )
        )
        if live.first() is None:
            row.closed_at = now
            await self.db.commit()
            raise ScannerLinkError()
        return row

    async def pair(self) -> str:
        if self.row.device_hash:
            raise ConflictError("Another phone is already using this link.", code="SCANNER_ALREADY_PAIRED")
        secret = secrets.token_urlsafe(32)
        self.row.device_hash = _hash(secret)
        self.row.connected_at = self.row.last_seen_at = datetime.now(UTC)
        await self.db.commit()
        return secret

    def require_device(self, secret: str) -> None:
        if not self.row.device_hash or not hmac.compare_digest(self.row.device_hash, _hash(secret)):
            raise ScannerLinkError()

    async def scan(self, code: str, client_event_id: uuid.UUID) -> dict:
        count = await self.db.execute(select(func.count(ScanEvent.seq)).where(ScanEvent.session_id == self.row.id))
        if count.scalar_one() >= MAX_EVENTS:
            raise ScannerLinkError("This scanner session is full. Create a new one on the laptop.")
        await self.db.execute(
            pg_insert(ScanEvent)
            .values(session_id=self.row.id, client_event_id=client_event_id, code=code)
            .on_conflict_do_nothing(constraint="uq_scan_events_client")
        )
        self.row.last_seen_at = datetime.now(UTC)
        await self.db.commit()
        match = (await resolve_codes(self.db, {code}, await business_today(self.db))).get(code)
        # The phone is told only what it scanned: no prices, stock or customer details.
        return {
            "known": match is not None,
            "name": match["product"]["name"] if match else None,
            "batch_no": match["batch"]["batch_no"] if match and match["batch"] else None,
        }

    async def disconnect(self) -> None:
        self.row.closed_at = datetime.now(UTC)
        await self.db.commit()
