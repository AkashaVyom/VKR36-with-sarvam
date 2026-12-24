"""One typed or spoken exchange with the agent. Used by staff screens and by the public shop page."""

import base64
import binascii
import uuid
from typing import Literal

from fastapi import status
from pydantic import Field
from sqlalchemy import select

from app.ai_engine.agent import Turn, respond, shop_name, use_allowance
from app.ai_engine.phrases import say
from app.core.exceptions import NotFoundError, ValidationFailure, Vkr36Error
from app.models.tenant.agent import AgentConversation, AgentMessage, AgentSettings
from app.models.tenant.commerce import Product
from app.schemas.fields import StrictModel
from app.tenancy.access import TenantAccess
from app.voice_engine import provider
from app.voice_engine.errors import VoiceError

Language = Literal["te", "hi", "en"]
AUDIO_TYPES = {"audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg", "audio/aac"}
MAX_AUDIO = 2_000_000


class StartBody(StrictModel):
    language: Language | None = None


class TextBody(StrictModel):
    text: str = Field(min_length=1, max_length=1000)
    speak: bool = False


class VoiceBody(StrictModel):
    audio_base64: str = Field(min_length=1, max_length=2_800_000)
    mime: str = Field(max_length=100)


async def find(access: TenantAccess, conversation_id: uuid.UUID, channel: str | None = None) -> AgentConversation:
    # The row lock keeps two quick messages in order.
    stmt = select(AgentConversation).where(AgentConversation.id == conversation_id).with_for_update()
    if channel:
        stmt = stmt.where(AgentConversation.channel == channel)
    row = (await access.db.execute(stmt)).scalar_one_or_none()
    if row is None:
        raise NotFoundError("Conversation not found.")
    return row


async def start(access: TenantAccess, settings: AgentSettings, language: str | None, channel: str = "browser") -> dict:
    language = language or settings.language
    greeting = say("greeting", language, shop=await shop_name(access))
    row = AgentConversation(
        id=uuid.uuid4(), channel=channel, language=language, created_by=access.ctx.user_id, state={}, summary=""
    )
    access.db.add(row)
    await access.db.flush()
    access.db.add(AgentMessage(conversation_id=row.id, role="agent", text=greeting))
    await access.db.commit()
    return {"id": row.id, "language": language, "reply": greeting}


async def _finish(turn: Turn, speak: bool) -> dict:
    reply = await respond(turn)
    audio = mime = problem = None
    settings = turn.settings
    if speak and provider.is_ready(settings.provider):
        # Audio is an extra: if it fails, the written reply is still returned with the reason.
        if await use_allowance(turn.access, settings):
            try:
                audio, mime = await provider.speak(settings.provider, reply.text, turn.language, settings.voice)
            except VoiceError as exc:
                problem = exc.message
        else:
            problem = "Today's AI limit has been reached."
    return {
        "reply": reply.text,
        "source": reply.source,
        "language": turn.language,
        "needs_person": turn.conversation.needs_person,
        "audio_base64": audio,
        "audio_mime": mime,
        "voice_problem": problem,
    }


async def text(
    access: TenantAccess,
    settings: AgentSettings,
    conversation_id: uuid.UUID,
    body: TextBody,
    *,
    channel: str | None = None,
    **options,
) -> dict:
    shop = await shop_name(access)
    conversation = await find(access, conversation_id, channel)
    return await _finish(Turn(access, conversation, settings, shop, body.text, **options), body.speak)


async def voice(
    access: TenantAccess,
    settings: AgentSettings,
    conversation_id: uuid.UUID,
    body: VoiceBody,
    *,
    channel: str | None = None,
    **options,
) -> dict:
    mime = body.mime.split(";")[0].strip().lower()
    if mime not in AUDIO_TYPES:
        raise ValidationFailure("This recording format is not supported.", code="AUDIO_UNSUPPORTED")
    try:
        audio = base64.b64decode(body.audio_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationFailure("The recording could not be read.", code="AUDIO_UNREADABLE") from exc
    if len(audio) > MAX_AUDIO:
        raise ValidationFailure("Keep each recording under 30 seconds.", code="AUDIO_TOO_LONG")
    if not provider.is_ready(settings.provider):
        raise VoiceError("Voice is off because no AI key has been added.", code="VOICE_NOT_CONFIGURED")
    shop = await shop_name(access)
    await find(access, conversation_id, channel)
    if not await use_allowance(access, settings):
        raise Vkr36Error(
            "Today's AI limit has been reached.",
            code="DAILY_LIMIT_REACHED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    names = select(Product.name).where(Product.is_active).order_by(Product.name).limit(100)
    keyterms = list((await access.db.execute(names)).scalars())
    await access.db.commit()  # hold no database connection while waiting for the AI service
    heard, detected = await provider.listen(settings.provider, audio, mime, keyterms)
    if not heard:
        raise ValidationFailure("I couldn't hear anything. Speak closer to the microphone.", code="NOTHING_HEARD")
    conversation = await find(access, conversation_id, channel)
    # Product names alone sound English, so a very short phrase keeps the caller's earlier language.
    if detected and (detected != "en" or len(heard.split()) >= 4):
        conversation.language = detected
    turn = Turn(access, conversation, settings, shop, heard[:1000], **options)
    return {"heard": heard, **await _finish(turn, True)}
