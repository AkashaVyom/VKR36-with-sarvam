"""Live PostgreSQL tests for payments, the public shop page and Gemini (replaced by a fake transport)."""

import asyncio
import base64
import json
import uuid

import httpx
import pytest

from app.core.config import get_settings
from app.public import limits
from app.voice_engine import gemini, sarvam
from tests.security.test_phase04_onboarding_employees_platform_postgres import _csrf_headers, _pg_ready
from tests.security.test_phase05_commerce_postgres import line, world  # noqa: F401
from tests.security.test_phase06_agent_postgres import AUDIO, FakeSarvam, begin, stocked

pytestmark = [
    pytest.mark.skipif(not _pg_ready(), reason="Set TEST_MASTER_DATABASE_URL to run."),
    pytest.mark.asyncio(loop_scope="module"),
]
SHOP = {
    "upi_id": "shop@okbank", "public_enabled": True, "public_show_price": True, "public_chat": True,
    "public_daily_messages": 200,
}  # fmt: skip


@pytest.fixture(autouse=True)
def fresh_limits():
    limits._seen.clear()


async def customer(a) -> str:
    return (await a.call("POST", "/customers", 201, json={"name": "Lakshmi"}))["customer"]["id"]


def bill(p, payments, *, qty="2", price="100", discount="0", who=None) -> dict:
    return {
        "idempotency_key": uuid.uuid4().hex,
        "customer_id": who,
        "discount": discount,
        "payments": [{"method": m, "amount": v} for m, v in payments],
        "items": [{"product_id": p["id"], "qty": qty, "unit_price": price}],
    }


async def test_split_payment_discount_and_limits(world):  # noqa: F811
    a = world.a
    p = await stocked(a, "Billing Item A")
    before = (await a.call("GET", "/billing/collection"))["methods"]
    sale = (await a.call("POST", "/sales", 201, json=bill(p, [("cash", "100"), ("upi", "85.50")], discount="14.50")))[
        "sale"
    ]
    assert [float(sale[k]) for k in ("subtotal", "discount", "total", "paid", "due")] == [200, 14.5, 185.5, 185.5, 0]
    after = (await a.call("GET", "/billing/collection"))["methods"]
    assert float(after["upi"]) - float(before.get("upi", 0)) == 85.5
    stock = await a.stock(p["id"])
    for body, code in (
        (bill(p, [("cash", "200.01")]), "PAYMENT_TOO_LARGE"),
        (bill(p, [], discount="201"), "DISCOUNT_TOO_LARGE"),
        (bill(p, [("card", "50")]), "CREDIT_NEEDS_CUSTOMER"),
    ):
        assert (await a.call("POST", "/sales", 409, json=body))["code"] == code
    assert await a.stock(p["id"]) == stock
    await a.call("POST", "/sales", 422, json=bill(p, [("bitcoin", "200")]))
    await a.call("POST", "/sales", 422, json=bill(p, [("cash", "-5")]))


async def test_dues_collection_and_reversals(world):  # noqa: F811
    a = world.a
    p = await stocked(a, "Billing Item B")
    sale = (await a.call("POST", "/sales", 201, json=bill(p, [("cash", "50")], who=await customer(a))))["sale"]
    assert float(sale["due"]) == 150

    async def dues() -> list:
        return [float(d["due"]) for d in (await a.call("GET", "/billing/dues"))["dues"] if d["id"] == sale["id"]]

    async def pay(amount: str, key: str | None = None):
        body = {"sale_id": sale["id"], "method": "upi", "amount": amount, "idempotency_key": key or uuid.uuid4().hex}
        return await a.client.post(a.base + "/billing/payments", headers=_csrf_headers(a.client), json=body)

    assert await dues() == [150]
    key = uuid.uuid4().hex
    same = await asyncio.gather(*(pay("40", key) for _ in range(3)))
    assert len({r.json()["data"]["number"] for r in same}) == 1 and await dues() == [110]
    codes = sorted(r.status_code for r in await asyncio.gather(pay("110"), pay("110")))
    assert codes == [201, 409] and await dues() == []
    payments = (await a.call("GET", f"/sales/{sale['id']}"))["sale"]["payments"]
    wrong = next(x for x in payments if float(x["amount"]) == 40)
    await a.call("POST", f"/billing/payments/{wrong['id']}/reverse")
    await a.call("POST", f"/billing/payments/{wrong['id']}/reverse", 409)
    assert await dues() == [40]
    done = (await a.call("POST", f"/sales/{sale['id']}/reverse", json={"reason": "returned"}))["sale"]
    assert float(done["paid"]) == 0 and float(done["due"]) == 0 and await dues() == []
    assert len(done["payments"]) == 6  # nothing was erased
    assert (await pay("1")).status_code == 409


async def test_billing_roles(world):  # noqa: F811
    p = await stocked(world.a, "Billing Item C")
    staff = await world.staff("employee")
    await staff.call("POST", "/sales", 201, json=bill(p, [("cash", "200")]))
    await staff.call("GET", "/billing/dues", 403)
    await staff.call("PUT", "/billing/shop", 403, json=SHOP)
    await world.a.call("PUT", "/billing/shop", 422, json={**SHOP, "upi_id": "bad id&am=1"})


async def test_public_page_is_off_until_enabled_and_hides_private_data(world):  # noqa: F811
    a = world.a
    await stocked(a, "Zyntrel Public", qty=17, price="250")
    await stocked(a, "Zyntrel Empty", qty=0)
    visitor, base = world.client(), a.base.replace("/tenants/", "/public/shops/")
    await a.call("PUT", "/billing/shop", json={**SHOP, "public_enabled": False})
    assert (await visitor.get(base)).status_code == 404
    assert (await visitor.get(base + "/products")).status_code == 404
    assert (await visitor.get("/api/v1/public/shops/t_nothing")).status_code == 404
    await a.call("PUT", "/billing/shop", json=SHOP)
    r = await visitor.get(base + "/products?q=zyntrel")
    items = {i["name"]: i for i in r.json()["data"]["products"]}
    assert items["Zyntrel Public"]["available"] and not items["Zyntrel Empty"]["available"]
    assert float(items["Zyntrel Public"]["price"]) == 250
    assert set(items["Zyntrel Public"]) == {"id", "name", "brand", "unit", "available", "price"}
    assert "shop@okbank" not in (await visitor.get(base)).text
    await a.call("PUT", "/billing/shop", json={**SHOP, "public_show_price": False})
    r = await visitor.get(base + "/products?q=zyntrel")
    assert all(i["price"] is None for i in r.json()["data"]["products"])
    assert (await visitor.get(a.base + "/products")).status_code == 401


async def test_public_chat(world):  # noqa: F811
    a = world.a
    await stocked(a, "Orvaline", price="333")
    await a.call("PUT", "/billing/shop", json={**SHOP, "public_show_price": False})
    visitor, base = world.client(), a.base.replace("/tenants/", "/public/shops/")
    cid = (await visitor.post(base + "/chat", json={"language": "en"})).json()["data"]["id"]

    async def tell(text: str, chat: str = cid) -> httpx.Response:
        limits._seen.clear()
        return await visitor.post(f"{base}/chat/{chat}/text", json={"text": text})

    r = (await tell("do you have orvaline")).json()["data"]
    assert "in stock" in r["reply"] and "333" not in r["reply"] and "source" not in r
    staff_chat, _ = await begin(a)
    assert (await tell("hi", staff_chat)).status_code == 404  # staff conversations are out of reach
    for text in ("order 1 orvaline", "Ravi", "9123456780", "yes"):
        r = (await tell(text)).json()["data"]
    assert "REQ-" in r["reply"]
    for _ in range(3):
        for text in ("order 1 orvaline", "Ravi", "9123456780", "yes"):
            r = (await tell(text)).json()["data"]
    assert "REQ-" not in r["reply"]
    mine = [x for x in (await a.call("GET", "/agent/order-requests"))["requests"] if x["caller_phone"] == "9123456780"]
    assert len(mine) == 3
    await a.call("PUT", "/billing/shop", json={**SHOP, "public_daily_messages": 1})
    assert (await tell("hello")).json()["error"]["code"] == "PUBLIC_LIMIT_REACHED"
    await a.call("PUT", "/billing/shop", json={**SHOP, "public_chat": False})
    assert (await tell("hello")).status_code == 404
    limits._seen.clear()
    codes = [(await visitor.get(base)).status_code for _ in range(95)]
    assert codes.count(429) == 5


class FakeGemini:
    def __init__(self) -> None:
        self.status, self.sent = 200, []
        self.heard = {"transcript": "Quorvex undha", "language": "te"}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        assert request.headers["x-goog-api-key"] == "g-key" and request.url.path == "/v1beta/interactions"
        body = json.loads(request.content)
        self.sent.append(body)
        if self.status != 200:
            return httpx.Response(self.status, json={"error": {"message": "g-key"}})
        if "tts" in body["model"]:
            item = {"type": "audio", "data": "V0FW", "mime_type": "audio/wav"}
        else:
            item = {"type": "text", "text": json.dumps(self.heard)}
        steps = [{"type": "thought"}, {"type": "model_output", "content": [item]}]
        return httpx.Response(200, json={"steps": steps})


async def test_gemini_voice_and_fallback_to_sarvam(world, monkeypatch):  # noqa: F811
    a = world.a
    await stocked(a, "Quorvex", price="90")
    g, s = FakeGemini(), FakeSarvam()
    s.heard, s.language = "Quorvex ఉందా", "te-IN"
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    get_settings.cache_clear()
    monkeypatch.setattr(gemini, "transport", httpx.MockTransport(g))
    monkeypatch.setattr(sarvam, "transport", httpx.MockTransport(s))
    try:
        cid, _ = await begin(a)
        path = f"/agent/conversations/{cid}/voice"
        r = await a.call("POST", path, json=AUDIO)
        assert r["audio_mime"] == "audio/wav" and r["language"] == "te" and "90 రూపాయలు" in r["reply"]
        assert g.sent[0]["store"] is False and g.sent[0]["input"][1]["data"] == AUDIO["audio_base64"]
        await a.call("POST", path, json={**AUDIO, "mime": "audio/mp4"})
        assert g.sent[2]["input"][1]["mime_type"] == "audio/m4a"
        g.status = 429
        err = await a.call("POST", path, 503, json=AUDIO)
        assert err["code"] == "GEMINI_BUSY" and "g-key" not in json.dumps(err)
        monkeypatch.setenv("SARVAM_API_KEY", "test-key")
        get_settings.cache_clear()
        r = await a.call("POST", path, json=AUDIO)
        assert r["heard"] == "Quorvex ఉందా" and r["audio_mime"] == "audio/mpeg"
        g.status, sent = 200, len(g.sent)
        chosen = {"language": "te", "share_quantity": False, "voice": "priya", "daily_limit": 100}
        await a.call("PUT", "/agent/settings", json={**chosen, "provider": "sarvam"})
        await a.call("POST", path, json=AUDIO)
        assert len(g.sent) == sent
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()
    assert base64.b64decode("V0FW") == b"WAV"
