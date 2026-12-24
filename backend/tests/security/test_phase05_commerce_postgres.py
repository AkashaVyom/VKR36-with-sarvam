"""Live PostgreSQL tests for products, stock, purchases, sales, import and the phone scanner."""

import asyncio
import base64
import io
import os
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import asyncpg
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from openpyxl import Workbook
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.password import hash_password
from app.core.config import get_settings
from app.database.connection_manager import tenant_connection_manager
from app.database.registry import resolve_active_tenant_db
from app.database.session import get_master_session
from app.main import create_app
from app.models.master.models import PlatformRole, Tenant, TenantMembership, User
from scripts.seed_master import seed_master_reference_data
from tests.security.test_phase04_onboarding_employees_platform_postgres import (
    TEST_MASTER_DSN,
    _csrf_headers,
    _drop_test_tenant_db_and_role,
    _pg_ready,
)

pytestmark = [
    pytest.mark.skipif(not _pg_ready(), reason="Set TEST_MASTER_DATABASE_URL to run."),
    pytest.mark.asyncio(loop_scope="module"),
]
PWD = "StrongPassphrase!2026"
FUTURE = (date.today() + timedelta(days=400)).isoformat()
SOON = (date.today() + timedelta(days=20)).isoformat()


class Api:
    """Signed-in client for one business."""

    def __init__(self, client: AsyncClient, code: str) -> None:
        self.client, self.base = client, f"/api/v1/tenants/{code}"

    async def call(self, method: str, path: str, expect: int = 200, **kw):
        r = await self.client.request(method, self.base + path, headers=_csrf_headers(self.client), **kw)
        assert r.status_code == expect, r.text
        return r.json().get("data") or r.json().get("error")

    async def product(self, **kw) -> dict:
        sku = "P" + uuid.uuid4().hex[:8].upper()
        body = {"sku": sku, "name": f"Product {sku}", "sale_price": "100", **kw}
        return (await self.call("POST", "/products", 201, json=body))["product"]

    async def supplier(self) -> str:
        return (await self.call("POST", "/suppliers", 201, json={"name": "Krishna Agro"}))["supplier"]["id"]

    async def buy(self, items: list[dict], expect: int = 201, key: str | None = None):
        body = {"supplier_id": await self.supplier(), "idempotency_key": key or uuid.uuid4().hex, "items": items}
        return await self.call("POST", "/purchases", expect, json=body)

    async def sell(self, items: list[dict], expect: int = 201, key: str | None = None):
        total = sum(Decimal(i["qty"]) * Decimal(i["unit_price"]) for i in items)
        paid = [{"method": "cash", "amount": str(round(total, 2))}]
        body = {"idempotency_key": key or uuid.uuid4().hex, "items": items, "payments": paid}
        return await self.call("POST", "/sales", expect, json=body)

    async def stock(self, product_id: str) -> float:
        return float((await self.call("GET", f"/products/{product_id}"))["product"]["stock"])


class World:
    pass


@pytest_asyncio.fixture(scope="module", loop_scope="module")
async def world(tmp_path_factory):
    import subprocess
    import sys
    from pathlib import Path

    os.environ["TENANT_SECRETS_FILE"] = str(tmp_path_factory.mktemp("secrets") / "tenants.json")
    get_settings.cache_clear()
    backend = Path(__file__).resolve().parents[2]
    env = {**os.environ, "MASTER_DATABASE_URL": TEST_MASTER_DSN}
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic-master.ini", "upgrade", "head"],
        cwd=backend, env=env, check=True, capture_output=True,
    )  # fmt: skip
    engine = create_async_engine(TEST_MASTER_DSN, connect_args={"statement_cache_size": 0})
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as s:
        await seed_master_reference_data(s)
    app = create_app()

    async def _master():
        async with factory() as s:
            yield s

    app.dependency_overrides[get_master_session] = _master
    w = World()
    w.factory, w.app, w.clients, w.tenants = factory, app, [], []

    def client() -> AsyncClient:
        c = AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver")
        w.clients.append(c)
        return c

    async def login(email: str) -> AsyncClient:
        c = client()
        r = await c.post("/api/v1/auth/login", json={"email": email, "password": PWD, "remember_me": False})
        assert r.status_code == 200, r.text
        return c

    async def user(email: str) -> uuid.UUID:
        async with factory() as s:
            row = User(
                full_name="T", email=email, password_hash=hash_password(PWD), status="active",
                email_verified_at=datetime.now(UTC), preferred_language="en",
            )  # fmt: skip
            s.add(row)
            await s.commit()
            return row.id

    async def business() -> Api:
        uid = uuid.uuid4().hex[:8]
        await user(f"o_{uid}@vkr36.in")
        c = await login(f"o_{uid}@vkr36.in")
        root = "/api/v1/onboarding"
        d = (await c.post(f"{root}/drafts", headers=_csrf_headers(c), json={})).json()["data"]["draft"]["id"]
        r = await c.patch(
            f"{root}/drafts/{d}",
            headers=_csrf_headers(c),
            json={
                "version": 1, "current_stage": 4, "industry_code": "AGRO",
                "business_info": {"legal_name": f"Shop {uid}", "city": "Guntur", "state": "Andhra Pradesh"},
                "business_config": {"invoice_prefix": "AG", "payment_terms_days": 15},
            },
        )  # fmt: skip
        assert r.status_code == 200, r.text
        r = await c.post(f"{root}/drafts/{d}/submit", headers=_csrf_headers(c), json={"idempotency_key": f"k-{uid}"})
        job = (await c.get(f"{root}/jobs/{r.json()['data']['job']['id']}")).json()["data"]["job"]
        assert job["state"] == "completed", job
        w.tenants.append((job["tenant_code"], job["tenant_id"]))
        return Api(c, job["tenant_code"])

    async def staff(role: str) -> Api:
        email = f"s_{uuid.uuid4().hex[:8]}@vkr36.in"
        uid = await user(email)
        async with factory() as s:
            role_id = (await s.execute(select(PlatformRole.id).where(PlatformRole.code == role))).scalar_one()
            s.add(
                TenantMembership(
                    user_id=uid, tenant_id=uuid.UUID(w.tenants[0][1]), platform_role_id=role_id, is_active=True
                )
            )
            await s.commit()
        return Api(await login(email), w.tenants[0][0])

    w.client, w.staff = client, staff
    try:
        w.a = await business()
        w.b = await business()
        yield w
    finally:
        for c in w.clients:
            await c.aclose()
        await tenant_connection_manager.dispose_all()
        for code, tid in w.tenants:
            await _drop_test_tenant_db_and_role(f"vkr36_tenant_{code}", f"vkr36_u_{code}")
            async with factory() as s:
                await s.execute(delete(Tenant).where(Tenant.id == uuid.UUID(tid)))
                await s.commit()
        await engine.dispose()
        os.environ.pop("TENANT_SECRETS_FILE")
        get_settings.cache_clear()


def line(p: dict, qty, batch: str = "B1", expiry: str = FUTURE, price="60") -> dict:
    return {"product_id": p["id"], "qty": str(qty), "unit_price": price, "batch_no": batch, "expiry_date": expiry}


async def test_purchase_adds_and_sale_uses_earliest_expiry_first(world):
    a = world.a
    p = await a.product()
    await a.buy([line(p, 5, "LATE", FUTURE), line(p, 3, "EARLY", SOON)])
    assert await a.stock(p["id"]) == 8
    sale = (await a.sell([{"product_id": p["id"], "qty": "4", "unit_price": "99.99"}]))["sale"]
    assert [(i["batch_no"], float(i["qty"])) for i in sale["items"]] == [("EARLY", 3), ("LATE", 1)]
    assert float(sale["total"]) == 399.96
    assert await a.stock(p["id"]) == 4
    moves = (await a.call("GET", f"/inventory/movements?product_id={p['id']}"))["movements"]
    assert sum(float(m["qty"]) for m in moves) == 4
    assert {m["reference"] for m in moves if m["kind"] == "sale"} == {sale["number"]}


async def test_cannot_oversell_even_with_simultaneous_sales(world):
    a = world.a
    p = await a.product()
    await a.buy([line(p, 5)])

    async def attempt() -> int:
        r = await a.client.post(
            a.base + "/sales",
            headers=_csrf_headers(a.client),
            json={
                "idempotency_key": uuid.uuid4().hex,
                "items": [{"product_id": p["id"], "qty": "2", "unit_price": "1"}],
                "payments": [{"method": "cash", "amount": "2"}],
            },
        )
        return r.status_code

    codes = await asyncio.gather(*(attempt() for _ in range(4)))
    assert sorted(codes) == [201, 201, 409, 409]
    assert await a.stock(p["id"]) == 1


async def test_repeated_save_moves_stock_once(world):
    a = world.a
    p = await a.product()
    key, supplier = uuid.uuid4().hex, await a.supplier()
    body = {"supplier_id": supplier, "idempotency_key": key, "items": [line(p, 5)]}
    results = await asyncio.gather(*(a.call("POST", "/purchases", 201, json=body) for _ in range(3)))
    assert len({r["purchase"]["number"] for r in results}) == 1
    assert await a.stock(p["id"]) == 5


async def test_reversals_restore_stock_and_happen_once(world):
    a = world.a
    p = await a.product()
    bought = (await a.buy([line(p, 5)]))["purchase"]
    sold = (await a.sell([{"product_id": p["id"], "qty": "2", "unit_price": "1"}]))["sale"]
    err = await a.call("POST", f"/purchases/{bought['id']}/reverse", 409, json={"reason": "wrong bill"})
    assert err["code"] == "INSUFFICIENT_STOCK"
    await a.call("POST", f"/sales/{sold['id']}/reverse", json={"reason": "customer returned"})
    await a.call("POST", f"/sales/{sold['id']}/reverse", 409, json={"reason": "customer returned"})
    assert await a.stock(p["id"]) == 5
    await a.call("POST", f"/purchases/{bought['id']}/reverse", json={"reason": "wrong bill"})
    assert await a.stock(p["id"]) == 0


async def test_expired_stock_is_not_sellable_and_batch_rules_hold(world):
    a = world.a
    p = await a.product()
    err = await a.buy([line(p, 1, "OLD", "2020-01-01")], 422)
    assert err["code"] == "ALREADY_EXPIRED"
    assert (await a.buy([{**line(p, 1), "batch_no": None}], 422))["code"] == "BATCH_REQUIRED"
    assert (await a.buy([{**line(p, 1), "expiry_date": None}], 422))["code"] == "EXPIRY_REQUIRED"
    await a.buy([line(p, 5, "B1", SOON)])
    assert (await a.buy([line(p, 5, "B1", FUTURE)], 409))["code"] == "BATCH_EXPIRY_MISMATCH"
    async with world.factory() as m:
        cfg = await resolve_active_tenant_db(m, world.tenants[0][0])
    async with (await tenant_connection_manager.get_session_factory(cfg))() as db:
        await db.execute(text("UPDATE batches SET expiry_date='2020-01-01' WHERE product_id=:p"), {"p": p["id"]})
        await db.commit()
        with pytest.raises(Exception, match="append-only"):
            await db.execute(text("DELETE FROM stock_movements"))
    err = await a.sell([{"product_id": p["id"], "qty": "1", "unit_price": "1"}], 409)
    assert err["code"] == "INSUFFICIENT_STOCK"
    alerts = await a.call("GET", "/inventory/alerts")
    assert any(b["product_id"] == p["id"] and b["status"] == "expired" for b in alerts["expiring"])
    assert any(x["id"] == p["id"] for x in alerts["low_stock"])


async def test_stock_count_correction(world):
    a = world.a
    p = await a.product()
    await a.buy([line(p, 5)])
    batch = (await a.call("GET", f"/products/{p['id']}"))["product"]["batches"][0]
    r = await a.call(
        "POST", "/inventory/adjustments",
        json={"batch_id": batch["id"], "counted_qty": "3.5", "reason": "two broken"},
    )  # fmt: skip
    assert float(r["difference"]) == -1.5
    assert await a.stock(p["id"]) == 3.5


async def test_roles(world):
    p = await world.a.product()
    await world.a.buy([line(p, 5)])
    staff = await world.staff("employee")
    await staff.sell([{"product_id": p["id"], "qty": "1", "unit_price": "1"}])
    await staff.call("GET", "/purchases", 403)
    await staff.call("POST", "/products", 403, json={"sku": "X", "name": "X"})
    accountant = await world.staff("accountant")
    await accountant.call("GET", "/purchases")
    await accountant.sell([{"product_id": p["id"], "qty": "1", "unit_price": "1"}], 403)


async def test_other_business_sees_nothing(world):
    a, b = world.a, world.b
    p = await a.product(code="8901234567890")
    await a.buy([line(p, 5)])
    assert (await b.call("GET", "/products"))["products"] == []
    await b.call("GET", f"/products/{p['id']}", 404)
    await b.call("GET", "/products/lookup?code=8901234567890", 404)
    await Api(b.client, world.tenants[0][0]).call("GET", "/products", 404)


async def test_barcodes_and_labels(world):
    a = world.a
    p, other = await a.product(), await a.product()
    await a.buy([line(p, 5, "LBL")])
    await a.call("POST", f"/products/{p['id']}/codes", 201, json={"code": "111222333"})
    await a.call("POST", f"/products/{other['id']}/codes", 409, json={"code": "111222333"})
    assert (await a.call("GET", "/products/lookup?code=111222333"))["product"]["id"] == p["id"]
    assert (await a.call("GET", f"/products/lookup?code={p['sku'].lower()}"))["product"]["id"] == p["id"]
    batch = (await a.call("GET", f"/products/{p['id']}"))["product"]["batches"][0]["id"]
    label = (await a.call("POST", f"/products/{p['id']}/labels", json={"batch_id": batch}))["code"]
    again = (await a.call("POST", f"/products/{p['id']}/labels", json={"batch_id": batch}))["code"]
    assert label == again
    assert (await a.call("GET", f"/products/lookup?code={label}"))["batch"]["batch_no"] == "LBL"


async def test_import_previews_then_saves_all_or_nothing(world):
    b = world.b

    def sheet(rows: list[list]) -> str:
        book = Workbook()
        head = ["SKU", "Product Name", "Unit", "Sale Price", "Quantity", "Batch No", "Expiry Date", "Barcode"]
        for row in [head, *rows]:
            book.active.append(row)
        buf = io.BytesIO()
        book.save(buf)
        return base64.b64encode(buf.getvalue()).decode()

    async def send(rows: list[list], dry: bool, expect: int = 200):
        body = {"filename": "stock.xlsx", "content_base64": sheet(rows), "dry_run": dry}
        return await b.call("POST", "/products/import", expect, json=body)

    good = [
        ["neem1", "Neem Oil", "Litre", 250.5, 10, "N1", datetime(2030, 5, 1), 8900000000017.0],
        ["neem1", "Neem Oil", "Litre", 250.5, 4, "N2", "31-12-2030", None],
    ]
    preview = await send(good, True)
    assert (preview["new_products"], preview["stock_entries"], preview["saved"]) == (1, 2, False)
    assert (await b.call("GET", "/products"))["total"] == 0
    bad = await send([*good, ["X", "Bad", "Kg", "abc", 1, "Z", FUTURE, None]], False)
    assert bad["saved"] is False and bad["errors"][0]["row"] == 4
    assert (await b.call("GET", "/products"))["total"] == 0
    assert (await send(good, False))["saved"] is True
    found = await b.call("GET", "/products/lookup?code=8900000000017")
    assert float(found["product"]["stock"]) == 14
    repeat = await send(good, False)
    assert repeat["error_count"] == 2 and repeat["saved"] is False
    err = await b.call(
        "POST", "/products/import", 422, json={"filename": "x.xlsx", "content_base64": "aGVsbG8=", "dry_run": True}
    )
    assert err["code"] == "IMPORT_UNREADABLE"


async def test_phone_scanner_lifecycle(world):
    a = world.a
    p = await a.product(code="SCAN-1")
    s = await a.call("POST", "/scanner/sessions", 201)
    phone = world.client()

    async def hit(path: str, token: str = s["token"], device: str | None = None, **kw):
        headers = {"X-Scanner-Link": token, **({"X-Scanner-Device": device} if device else {})}
        return await phone.post(f"/api/v1/scanner/{path}", headers=headers, **kw)

    def body(code: str) -> dict:
        return {"code": code, "client_event_id": str(uuid.uuid4())}

    assert (await hit("pair", s["token"][:-2] + "zz")).status_code == 401
    forged = s["token"].replace(world.tenants[0][0], world.tenants[1][0])
    assert (await hit("pair", forged)).status_code == 401
    r = await hit("pair")
    secret = r.json()["data"]["device_secret"]
    assert (await hit("pair")).status_code == 409
    assert (await hit("scan", device="wrong", json=body("SCAN-1"))).status_code == 401
    once = body("SCAN-1")
    for _ in range(2):
        r = await hit("scan", device=secret, json=once)
        assert r.json()["data"] == {"known": True, "name": p["name"], "batch_no": None}
    r = await hit("scan", device=secret, json=body("NOPE"))
    assert r.json()["data"]["known"] is False
    path = f"/scanner/sessions/{s['id']}/events"
    got = await a.call("GET", path)
    assert got["status"] == "connected"
    assert [e["code"] for e in got["events"]] == ["SCAN-1", "NOPE"]
    assert got["events"][0]["match"]["product"]["id"] == p["id"] and got["events"][1]["match"] is None
    assert (await a.call("GET", f"{path}?after={got['events'][-1]['seq']}"))["events"] == []
    # The phone's credentials open nothing else, and other staff cannot read the session.
    r = await phone.get(f"{a.base}/products", headers={"X-Scanner-Link": s["token"], "X-Scanner-Device": secret})
    assert r.status_code == 401
    staff = await world.staff("manager")
    await staff.call("GET", path, 404)
    await a.call("DELETE", f"/scanner/sessions/{s['id']}")
    assert (await hit("scan", device=secret, json=body("SCAN-1"))).status_code == 401

    # Signing out on the laptop disconnects the phone.
    s2 = await staff.call("POST", "/scanner/sessions", 201)
    secret2 = (await hit("pair", s2["token"])).json()["data"]["device_secret"]
    assert (await hit("scan", s2["token"], secret2, json=body("SCAN-1"))).status_code == 200
    await staff.client.post("/api/v1/auth/logout", headers=_csrf_headers(staff.client))
    assert (await hit("scan", s2["token"], secret2, json=body("SCAN-1"))).status_code == 401


async def test_business_still_opens_after_restart(world):
    """Tenant passwords must not live only in process memory."""
    a = world.a
    async with world.factory() as m:
        cfg = await resolve_active_tenant_db(m, world.tenants[0][0])
    saved = os.environ.pop(cfg.credential_ref)
    await tenant_connection_manager.dispose_all()
    try:
        await a.call("GET", "/products")
    finally:
        os.environ[cfg.credential_ref] = saved


async def test_upgrading_an_existing_business_keeps_access(world):
    """New tables created by the provisioning user must be usable by the tenant's own role."""
    from app.tenancy.migration_manager import _asyncpg_dsn, _run_alembic_sync, build_privileged_tenant_dsn

    code = world.tenants[1][0]
    dsn = build_privileged_tenant_dsn(f"vkr36_tenant_{code}")
    conn = await asyncpg.connect(_asyncpg_dsn(dsn))
    try:
        await tenant_connection_manager.dispose_tenant(code)
        await conn.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
        await conn.execute(f'GRANT USAGE ON SCHEMA public TO "vkr36_u_{code}"')
    finally:
        await conn.close()
    status, output = await asyncio.to_thread(_run_alembic_sync, dsn, "head")
    assert status == 0, output
    assert (await world.b.call("GET", "/products"))["products"] == []


async def test_password_survives_without_local_files_when_a_key_is_set(world, monkeypatch):
    """Hosts such as Render erase local files, so the encrypted copy in the master DB must be enough."""
    from app.database.tenant_secrets import save_tenant_secret
    from app.models.master.models import TenantSecret

    async with world.factory() as m:
        cfg = await resolve_active_tenant_db(m, world.tenants[0][0])
    password = os.environ[cfg.credential_ref]
    monkeypatch.setenv("TENANT_SECRETS_KEY", "a" * 40)
    monkeypatch.setenv("TENANT_SECRETS_FILE", "")
    monkeypatch.delenv(cfg.credential_ref)
    get_settings.cache_clear()
    try:
        async with world.factory() as m:
            await save_tenant_secret(m, cfg.credential_ref, password)
            await m.commit()
            stored = (await m.get(TenantSecret, cfg.credential_ref)).ciphertext
        assert password not in stored
        await tenant_connection_manager.dispose_all()
        await world.a.call("GET", "/products")
        monkeypatch.setenv("TENANT_SECRETS_KEY", "b" * 40 + "," + "a" * 40)
        get_settings.cache_clear()
        await tenant_connection_manager.dispose_all()
        await world.a.call("GET", "/products")
        monkeypatch.setenv("TENANT_SECRETS_KEY", "b" * 40)
        get_settings.cache_clear()
        await tenant_connection_manager.dispose_all()
        await world.a.call("GET", "/products", 503)
    finally:
        async with world.factory() as m:
            await m.execute(delete(TenantSecret).where(TenantSecret.credential_ref == cfg.credential_ref))
            await m.commit()
        monkeypatch.undo()
        get_settings.cache_clear()
        await tenant_connection_manager.dispose_all()
