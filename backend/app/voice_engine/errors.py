"""Shared error for the voice and language services."""

from fastapi import status

from app.core.exceptions import Vkr36Error


class VoiceError(Vkr36Error):
    def __init__(self, message: str, code: str = "VOICE_UNAVAILABLE") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_503_SERVICE_UNAVAILABLE)
