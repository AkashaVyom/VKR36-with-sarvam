"""Sarvam AI connection: speech to text, text to speech and chat. No other module talks to Sarvam."""

import json
import logging

import httpx
from fastapi import status

from app.core.config import get_settings
from app.core.exceptions import Vkr36Error

logger = logging.getLogger("vkr36.sarvam")

BASE_URL = "https://api.sarvam.ai"
LANGUAGES = {"te": "te-IN", "hi": "hi-IN", "en": "en-IN"}
VOICES = ("priya", "neha", "kavya", "ritu", "shubh", "rahul", "aditya", "vijay")
# Tests replace this with a fake transport. The app itself never pretends that Sarvam answered.
transport: httpx.AsyncBaseTransport | None = None


class SarvamError(Vkr36Error):
    def __init__(self, message: str, code: str = "SARVAM_UNAVAILABLE") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_503_SERVICE_UNAVAILABLE)


def is_ready() -> bool:
    return bool(get_settings().SARVAM_API_KEY)


async def _post(path: str, **request) -> dict:
    key = get_settings().SARVAM_API_KEY
    if not key:
        raise SarvamError("Voice is off because no Sarvam key has been added.", code="SARVAM_NOT_CONFIGURED")
    try:
        async with httpx.AsyncClient(base_url=BASE_URL, timeout=25, transport=transport) as client:
            response = await client.post(path, headers={"api-subscription-key": key}, **request)
    except httpx.HTTPError as exc:
        logger.warning("Sarvam %s failed: %s", path, type(exc).__name__)
        raise SarvamError("Sarvam could not be reached. Please try again.") from exc
    if response.status_code != 200:
        logger.warning("Sarvam %s returned %s", path, response.status_code)
        if response.status_code == 402:
            raise SarvamError("The Sarvam credit has run out.", code="SARVAM_NO_CREDIT")
        if response.status_code in (401, 403):
            raise SarvamError("Sarvam did not accept the key.", code="SARVAM_KEY_REJECTED")
        if response.status_code == 429:
            raise SarvamError("Sarvam is busy. Wait a moment and try again.", code="SARVAM_BUSY")
        raise SarvamError("Sarvam could not process this request. Please try again.")
    try:
        return response.json()
    except ValueError as exc:
        raise SarvamError("Sarvam sent an unreadable answer.") from exc


async def listen(audio: bytes, mime: str, language: str | None, keyterms: list[str]) -> tuple[str, str | None]:
    """Return what was said, with English words kept in English letters, and the detected language."""
    data = {
        "model": "saaras:v4",
        "mode": "codemix",
        "language_code": LANGUAGES[language] if language else "unknown",
    }
    if keyterms:
        data["keyterms"] = json.dumps([k[:64] for k in keyterms[:50]], ensure_ascii=False)
    extension = mime.split("/")[-1]
    result = await _post("/speech-to-text", data=data, files={"file": (f"speech.{extension}", audio, mime)})
    heard = str(result.get("transcript") or "").strip()
    detected = str(result.get("language_code") or "")[:2]
    return heard, detected if detected in LANGUAGES else None


async def speak(text: str, language: str, voice: str) -> str:
    """Return MP3 audio as base64."""
    result = await _post(
        "/text-to-speech",
        json={
            "text": text[:2500],
            "language_code": LANGUAGES[language],
            "model": "bulbul:v3",
            "speaker": voice,
            "output_audio_codec": "mp3",
        },
    )
    audios = result.get("audios")
    if not isinstance(audios, list) or not audios:
        raise SarvamError("Sarvam sent no audio.")
    return str(audios[0])


async def chat(system: str, user: str, *, schema: dict | None = None, max_tokens: int = 300) -> str:
    body: dict = {
        "model": "sarvam-105b-conversations",
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "temperature": 0.1,
        "max_tokens": max_tokens,
        "reasoning_effort": None,
    }
    if schema:
        body["response_format"] = {"type": "json_schema", "json_schema": {"name": "answer", "schema": schema}}
    result = await _post("/v1/chat/completions", json=body)
    try:
        return str(result["choices"][0]["message"]["content"] or "").strip()
    except (KeyError, IndexError, TypeError) as exc:
        raise SarvamError("Sarvam sent an unreadable answer.") from exc
