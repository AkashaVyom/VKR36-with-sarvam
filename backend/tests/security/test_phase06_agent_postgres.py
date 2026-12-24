"""Live PostgreSQL tests for the AI agent. Sarvam is replaced by a fake transport: these do not prove live voice."""

import base64
import json
import uuid

import httpx
import pytest

from app.ai_engine.phrases import PHRASES
from app.ai_engine.understand import find_phone
from app.core.config import get_settings
from app.voice_engine import sarvam
from tests.security.test_phase04_onboarding_employees_platform_postgres import _pg_ready
from tests.security.test_phase05_commerce_postgres import line, world  # noqa: F401

pytestmark = [
    pytest.mark.skipif(not _pg_ready(), reason="Set TEST_MASTER_DATABASE_URL to run."),
    pytest.mark.asyncio(loop_scope="module"),
]
AUDIO = {"audio_base64": base64.b64encode(b"recording").decode(), "mime": "audio/webm;codecs=opus"}


class FakeSarvam:
    def __init__(self) -> None:
        self.heard, self.language, self.chat, self.fail, self.requests = "", "en-IN", [], {}, []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.requests.append((path, request))
        assert request.headers["api-subscription-key"] == "test-key"
        if path in self.fail:
            return httpx.Response(self.fail[path], json={})
        if path == "/speech-to-text":
            return httpx.Response(200, json={"transcript": self.heard, "language_code": self.language})
        if path == "/text-to-speech":
            return httpx.Response(200, json={"audios": ["TVAz"]})
        return httpx.Response(200, json={"choices": [{"message": {"content": self.chat.pop(0)}}]})

    def count(self, path: str) -> int:
        return sum(1 for p, _ in self.requests if p == path)


@pytest.fixture
def fake(monkeypatch):
    f = FakeSarvam()
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    get_settings.cache_clear()
    monkeypatch.setattr(sarvam, "transport", httpx.MockTransport(f))
    yield f
    monkeypatch.undo()
    get_settings.cache_clear()


async def begin(a, language="en"):
    cid = (await a.call("POST", "/agent/conversations", 201, json={"language": language}))["id"]

    async def tell(text: str) -> dict:
        return await a.call("POST", f"/agent/conversations/{cid}/text", json={"text": text})

    return cid, tell


async def stocked(a, name: str, qty=20, price="450", **kw) -> dict:
    p = await a.product(name=name, sale_price=price, unit="litre", **kw)
    if qty:
        await a.buy([line(p, qty)])
    return p


async def test_phrases_complete():
    import string

    for key, versions in PHRASES.items():
        assert set(versions) == {"en", "te", "hi"}, key
        fields = {frozenset(f for _, f, _, _ in string.Formatter().parse(t) if f) for t in versions.values()}
        assert len(fields) == 1, key


async def test_stock_and_price_without_any_ai(world):  # noqa: F811
    a = world.a
    p = await stocked(a, "Imidaclor 17.8 SL", aliases="ఇమిడాక్లోర్")
    _, tell = await begin(a)
    r = await tell("Do you have imidaclore?")  # small spelling mistake
    assert "Imidaclor 17.8 SL is in stock" in r["reply"] and "450 rupees per litre" in r["reply"]
    assert r["source"] == f"Live stock: {p['sku']}" and "20" not in r["reply"]
    await a.sell([{"product_id": p["id"], "qty": "20", "unit_price": "1"}])
    assert "out of stock" in (await tell("what is the price"))["reply"]  # remembers the product, reads live stock
    r = await tell("ఇమిడాక్లోర్ ఉందా")
    assert r["language"] == "te" and "స్టాక్‌లో లేదు" in r["reply"]


async def test_similar_products_are_asked_about(world):  # noqa: F811
    a = world.a
    await stocked(a, "Zubrox Gold")
    await stocked(a, "Zubrox Silver")
    _, tell = await begin(a)
    r = (await tell("zubrox price"))["reply"]
    assert "Zubrox Gold" in r and "Zubrox Silver" in r and "rupees" not in r
    assert "Zubrox Silver is in stock" in (await tell("zubrox silver"))["reply"]


async def test_order_request_needs_staff_approval(world):  # noqa: F811
    a = world.a
    p = await stocked(a, "Quillant Pro", qty=10)
    cid, tell = await begin(a)
    assert "How many litre" in (await tell("I want to order Quillant Pro"))["reply"]
    assert "don't have 50" in (await tell("50 litres"))["reply"]
    assert "your name" in (await tell("four"))["reply"]
    assert "phone number" in (await tell("My name is Ravi Kumar"))["reply"]
    assert "phone number" in (await tell("98765"))["reply"]
    r = (await tell("98765 43210"))["reply"]
    assert "Ravi Kumar" in r and "4 litre" in r
    r = (await tell("yes"))["reply"]
    assert "not confirmed yet" in r and "REQ-" in r
    assert await a.stock(p["id"]) == 10
    req = next(x for x in (await a.call("GET", "/agent/order-requests"))["requests"] if x["product_name"] == p["name"])
    staff = await world.staff("accountant")
    await staff.call("POST", f"/agent/order-requests/{req['id']}/approve", 403)
    sale = (await a.call("POST", f"/agent/order-requests/{req['id']}/approve"))["sale"]
    assert sale["party_name"] == "Ravi Kumar" and float(sale["total"]) == 1800
    assert await a.stock(p["id"]) == 6
    await a.call("POST", f"/agent/order-requests/{req['id']}/approve", 409)
    assert await a.stock(p["id"]) == 6
    chats = (await a.call("GET", "/agent/conversations"))["conversations"]
    assert "REQ-" in next(c for c in chats if c["id"] == cid)["summary"]


async def test_failed_approval_leaves_request_open(world):  # noqa: F811
    a = world.a
    p = await stocked(a, "Vexalon", qty=5)
    _, tell = await begin(a)
    for text in ("order 5 vexalon", "Sita", "9876543211", "yes"):
        r = await tell(text)
    assert "REQ-" in r["reply"]
    await a.sell([{"product_id": p["id"], "qty": "3", "unit_price": "1"}])
    req = next(x for x in (await a.call("GET", "/agent/order-requests"))["requests"] if x["product_name"] == "Vexalon")
    err = await a.call("POST", f"/agent/order-requests/{req['id']}/approve", 409)
    assert err["code"] == "INSUFFICIENT_STOCK"
    await a.call("POST", f"/agent/order-requests/{req['id']}/reject")
    assert await a.stock(p["id"]) == 2


async def test_dosage_emergency_and_person(world):  # noqa: F811
    a = world.a
    await stocked(a, "Trimaxol")
    cid, tell = await begin(a)
    assert "can't advise" in (await tell("how much to mix trimaxol for cotton"))["reply"]
    assert "can't advise" in (await tell("trimaxol dosage per acre"))["reply"]
    await tell("order trimaxol")
    assert "108" in (await tell("my son swallowed it"))["reply"]
    assert "108" in (await tell("విషం తాగేశాడు"))["reply"]
    chats = (await a.call("GET", "/agent/conversations"))["conversations"]
    me = next(c for c in chats if c["id"] == cid)
    assert me["needs_person"] and "emergency" in me["summary"]


async def test_shop_information(world, fake):  # noqa: F811
    a = world.a
    note = {"title": "Shop timings", "content": "Open 9 am to 8 pm, Monday to Saturday."}
    await a.call("POST", "/agent/notes", 201, json=note)
    _, tell = await begin(a)
    fake.chat = ["We are open from 9 am to 8 pm."]
    r = await tell("What are your timings?")
    assert r["reply"] == "We are open from 9 am to 8 pm." and "Shop timings" in r["source"]
    fake.chat = ["We are open until 11 pm."]  # a number that is not in the notes is refused
    assert (await tell("What are your timings?"))["reply"] == note["content"]
    fake.fail = {"/v1/chat/completions": 500}
    assert (await tell("What are your timings?"))["reply"] == note["content"]
    # Another business has no such note.
    _, other = await begin(world.b)
    assert "9 am" not in (await other("What are your timings?"))["reply"]


async def test_ai_cannot_supply_stock_or_price(world, fake):  # noqa: F811
    a = world.a
    await stocked(a, "Nimbrel", price="75")
    _, tell = await begin(a, "te")
    fake.chat = [json.dumps({"intent": "product", "products": ["Nimbrel"], "quantity": None, "price": 1})]
    r = await tell("నింబ్రెల్ ఉందా")
    assert "Nimbrel" in r["reply"] and "75 రూపాయలు" in r["reply"]
    fake.chat = ["Sure, it is free today!"]
    r = await tell("blorptastic zzz")
    assert "free" not in r["reply"] and r["source"] is None


async def test_voice_turn(world, fake):  # noqa: F811
    a = world.a
    await stocked(a, "Corvadine", price="120")
    cid, _ = await begin(a)
    fake.heard, fake.language = "Corvadine స్టాక్ ఉందా", "te-IN"
    r = await a.call("POST", f"/agent/conversations/{cid}/voice", json=AUDIO)
    assert r["heard"] == fake.heard and r["language"] == "te" and r["audio_base64"] == "TVAz"
    assert "120 రూపాయలు" in r["reply"]
    assert fake.count("/v1/chat/completions") == 0  # simple questions cost no AI
    form = fake.requests[0][1].content
    assert b"saaras:v4" in form and b"codemix" in form and b"Corvadine" in form
    spoken = json.loads(fake.requests[1][1].content)
    assert spoken["language_code"] == "te-IN" and spoken["model"] == "bulbul:v3"
    fake.fail = {"/text-to-speech": 402}
    r = await a.call("POST", f"/agent/conversations/{cid}/voice", json=AUDIO)
    assert r["audio_base64"] is None and "credit" in r["voice_problem"] and "120" in r["reply"]
    fake.fail = {"/speech-to-text": 403}
    err = await a.call("POST", f"/agent/conversations/{cid}/voice", 503, json=AUDIO)
    assert err["code"] == "SARVAM_KEY_REJECTED" and "test-key" not in json.dumps(err)


async def test_daily_limit_and_missing_key(world, fake, monkeypatch):  # noqa: F811
    b = world.b
    cid, _ = await begin(b)
    settings = {"language": "en", "share_quantity": True, "voice": "priya", "daily_limit": 1}
    await b.call("PUT", "/agent/settings", json=settings)
    fake.heard = "hello"
    before = (await b.call("GET", "/agent/status"))["used_today"]
    if before == 0:
        await b.call("POST", f"/agent/conversations/{cid}/voice", json=AUDIO)
    sent = len(fake.requests)
    err = await b.call("POST", f"/agent/conversations/{cid}/voice", 429, json=AUDIO)
    assert err["code"] == "DAILY_LIMIT_REACHED" and len(fake.requests) == sent
    monkeypatch.setenv("SARVAM_API_KEY", "")
    get_settings.cache_clear()
    err = await b.call("POST", f"/agent/conversations/{cid}/voice", 503, json=AUDIO)
    assert err["code"] == "VOICE_NOT_CONFIGURED"
    assert (await b.call("GET", "/agent/status"))["voice_ready"] is False


async def test_agent_access(world):  # noqa: F811
    cid, _ = await begin(world.a)
    await world.b.call("POST", f"/agent/conversations/{cid}/text", 404, json={"text": "hi"})
    await (await world.staff("employee")).call("POST", "/agent/conversations", 403, json={})
    await (await world.staff("manager")).call("POST", "/agent/notes", 403, json={"title": "x", "content": "y"})
    assert uuid.UUID(cid)


async def test_phone_numbers():
    assert find_phone("+91 98765 43210") == "9876543210"
    assert find_phone("౯౮౭౬౫ ౪౩౨౧౦") == "9876543210"
    assert find_phone("12345") is None


async def test_product_code_does_not_hide_the_quantity():
    from types import SimpleNamespace

    from app.ai_engine.understand import Catalogue, understand_simply

    items = [
        SimpleNamespace(name="Orvaline", aliases="", brand="", sku="P1E5"),
        SimpleNamespace(name="Urea", aliases="", brand="", sku="IMI-1"),
    ]
    for text, sku, quantity in (("order 1 orvaline", "P1E5", 1), ("order 5 IMI-1", "IMI-1", 5)):
        matches, used = Catalogue(items).match(text)
        assert [m.sku for m in matches] == [sku]
        assert understand_simply(text, True, used).quantity == quantity
