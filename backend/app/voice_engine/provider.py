"""Chooses between Gemini and Sarvam. In automatic mode the second is tried if the first fails."""

import base64
from collections.abc import Awaitable, Callable

from app.voice_engine import gemini, sarvam
from app.voice_engine.errors import VoiceError

CHOICES = ("auto", "gemini", "sarvam")
_MODULES = {"gemini": gemini, "sarvam": sarvam}


def order(choice: str) -> list[str]:
    names = ["gemini", "sarvam"] if choice == "auto" else [choice]
    return [n for n in names if _MODULES[n].is_ready()]


def is_ready(choice: str) -> bool:
    return bool(order(choice))


async def _first[T](choice: str, tasks: dict[str, Callable[[], Awaitable[T]]]) -> T:
    names = order(choice)
    if not names:
        raise VoiceError("Voice is off because no AI key has been added.", code="VOICE_NOT_CONFIGURED")
    problem: VoiceError | None = None
    for name in names:
        try:
            return await tasks[name]()
        except VoiceError as exc:
            problem = exc
    raise problem  # type: ignore[misc]


async def listen(choice: str, audio: bytes, mime: str, keyterms: list[str]) -> tuple[str, str | None]:
    return await _first(
        choice,
        {
            "gemini": lambda: gemini.listen(base64.b64encode(audio).decode(), mime, keyterms),
            "sarvam": lambda: sarvam.listen(audio, mime, None, keyterms),
        },
    )


async def speak(choice: str, text: str, language: str, sarvam_voice: str) -> tuple[str, str]:
    async def with_sarvam() -> tuple[str, str]:
        return await sarvam.speak(text, language, sarvam_voice), "audio/mpeg"

    return await _first(choice, {"gemini": lambda: gemini.speak(text), "sarvam": with_sarvam})


async def chat(choice: str, system: str, user: str, *, schema: dict | None = None) -> str:
    return await _first(
        choice,
        {
            "gemini": lambda: gemini.chat(system, user, schema=schema),
            "sarvam": lambda: sarvam.chat(system, user, schema=schema),
        },
    )
