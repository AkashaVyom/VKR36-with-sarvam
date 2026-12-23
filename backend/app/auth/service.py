"""Core authentication service: registration, verification, login, rotation, sessions, recovery."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.audit import record_auth_event
from app.auth.password import hash_password, validate_password_policy, verify_password
from app.auth.rate_limit import enforce_rate_limit, record_attempt
from app.auth.tokens import (
    AuthenticationError,
    create_access_token,
    generate_opaque_token,
    hash_opaque_token,
)
from app.core.config import get_settings
from app.core.constants import AccountStatus
from app.core.exceptions import NotFoundError, ValidationFailure
from app.models.master.models import (
    AuthSession,
    EmailVerificationToken,
    PasswordResetToken,
    RefreshToken,
    User,
)
from app.notifications.email_service import EmailService, email_service


def _normalize_email(email: str) -> str:
    return email.strip().lower()


class AuthService:
    def __init__(self, session: AsyncSession, mailer: EmailService | None = None) -> None:
        self._session = session
        self._mailer = mailer or email_service

    async def register_user(
        self,
        *,
        full_name: str,
        email: str,
        mobile_number: str | None,
        password: str,
        confirm_password: str,
        preferred_language: str,
        accept_terms: bool,
        ip_address: str | None,
    ) -> str:
        if not accept_terms:
            raise ValidationFailure("Terms acceptance is required.", code="TERMS_REQUIRED")
        if password != confirm_password:
            raise ValidationFailure("Password and confirmation do not match.", code="PASSWORD_MISMATCH")

        norm_email = _normalize_email(email)
        await enforce_rate_limit(
            self._session,
            scope="register",
            identifier=ip_address or norm_email,
            ip_address=ip_address,
            max_attempts=10,
            window_minutes=15,
        )
        validate_password_policy(password)

        existing = (await self._session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        if existing is not None:
            await record_attempt(
                self._session, scope="register", identifier=norm_email, ip_address=ip_address, succeeded=False
            )
            await record_auth_event(
                self._session,
                event_type="registration_duplicate_suppressed",
                outcome="suppressed",
                user_id=existing.id,
            )
            await self._session.commit()
            return "If eligible, a verification email has been sent to the provided address."

        pwd_hash = hash_password(password)
        user = User(
            email=norm_email,
            full_name=full_name.strip(),
            mobile_number=mobile_number.strip() if mobile_number else None,
            password_hash=pwd_hash,
            status=AccountStatus.PENDING_VERIFICATION.value,
            preferred_language=preferred_language,
            is_active=True,
        )
        self._session.add(user)
        await self._session.flush()

        raw_token = generate_opaque_token()
        settings = get_settings()
        verif = EmailVerificationToken(
            user_id=user.id,
            token_hash=hash_opaque_token(raw_token),
            expires_at=datetime.now(UTC) + timedelta(hours=settings.EMAIL_VERIFICATION_EXPIRE_HOURS),
        )
        self._session.add(verif)
        await record_auth_event(
            self._session,
            event_type="registration_requested",
            outcome="success",
            user_id=user.id,
        )
        await self._session.commit()
        await self._mailer.send_verification_email(
            to_email=user.email,
            full_name=user.full_name,
            token=raw_token,
            lang=user.preferred_language,
        )
        return "If eligible, a verification email has been sent to the provided address."

    async def verify_email(self, *, raw_token: str) -> None:
        token_hash = hash_opaque_token(raw_token)
        now = datetime.now(UTC)
        stmt = select(EmailVerificationToken).where(EmailVerificationToken.token_hash == token_hash).with_for_update()
        rec = (await self._session.execute(stmt)).scalar_one_or_none()
        if rec is None or rec.consumed_at is not None or rec.invalidated_at is not None or rec.expires_at <= now:
            raise ValidationFailure("Verification token is invalid or expired.", code="INVALID_VERIFICATION_TOKEN")

        rec.consumed_at = now
        user = (await self._session.execute(select(User).where(User.id == rec.user_id).with_for_update())).scalar_one()
        if user.status == AccountStatus.PENDING_VERIFICATION.value:
            user.status = AccountStatus.ACTIVE.value
        user.email_verified_at = now
        await record_auth_event(self._session, event_type="email_verified", outcome="success", user_id=user.id)
        await self._session.commit()

    async def resend_verification(self, *, email: str, ip_address: str | None) -> str:
        norm_email = _normalize_email(email)
        await enforce_rate_limit(
            self._session,
            scope="resend_verification",
            identifier=norm_email,
            ip_address=ip_address,
            max_attempts=3,
            window_minutes=15,
        )
        await record_attempt(
            self._session, scope="resend_verification", identifier=norm_email, ip_address=ip_address, succeeded=False
        )
        user = (await self._session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        if user is not None and user.status == AccountStatus.PENDING_VERIFICATION.value:
            now = datetime.now(UTC)
            await self._session.execute(
                update(EmailVerificationToken)
                .where(
                    EmailVerificationToken.user_id == user.id,
                    EmailVerificationToken.consumed_at.is_(None),
                    EmailVerificationToken.invalidated_at.is_(None),
                )
                .values(invalidated_at=now)
            )
            raw_token = generate_opaque_token()
            settings = get_settings()
            self._session.add(
                EmailVerificationToken(
                    user_id=user.id,
                    token_hash=hash_opaque_token(raw_token),
                    expires_at=now + timedelta(hours=settings.EMAIL_VERIFICATION_EXPIRE_HOURS),
                )
            )
            await record_auth_event(
                self._session, event_type="verification_requested", outcome="success", user_id=user.id
            )
            await self._session.commit()
            await self._mailer.send_verification_email(
                to_email=user.email, full_name=user.full_name, token=raw_token, lang=user.preferred_language
            )
        else:
            await self._session.commit()
        return "If the account requires verification, a new verification email has been sent."

    async def login(
        self,
        *,
        email: str,
        password: str,
        ip_address: str | None,
        user_agent: str | None,
    ) -> tuple[User, AuthSession, str, str]:
        norm_email = _normalize_email(email)
        await enforce_rate_limit(
            self._session,
            scope="login",
            identifier=norm_email,
            ip_address=ip_address,
            max_attempts=5,
            window_minutes=15,
        )

        user = (await self._session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        valid, needs_rehash = (
            verify_password(password, user.password_hash or "") if user is not None else (False, False)
        )
        if not valid or user is None:
            await record_attempt(
                self._session, scope="login", identifier=norm_email, ip_address=ip_address, succeeded=False
            )
            await record_auth_event(
                self._session,
                event_type="login_failed",
                outcome="denied",
                user_id=user.id if user else None,
            )
            await self._session.commit()
            raise AuthenticationError("Invalid email or password.", code="INVALID_CREDENTIALS")

        if user.status == AccountStatus.PENDING_VERIFICATION.value or user.email_verified_at is None:
            await record_auth_event(
                self._session, event_type="login_blocked_unverified", outcome="denied", user_id=user.id
            )
            await self._session.commit()
            raise AuthenticationError("Email verification is required before signing in.", code="EMAIL_NOT_VERIFIED")

        if user.status in (AccountStatus.SUSPENDED.value, AccountStatus.DISABLED.value) or not user.is_active:
            await record_auth_event(self._session, event_type="login_blocked_status", outcome="denied", user_id=user.id)
            await self._session.commit()
            raise AuthenticationError("Account is not active.", code="ACCOUNT_INACTIVE")

        if needs_rehash:
            user.password_hash = hash_password(password)

        now = datetime.now(UTC)
        user.last_login_at = now
        settings = get_settings()
        family_id = uuid.uuid4()
        auth_session = AuthSession(
            user_id=user.id,
            token_family_id=family_id,
            user_agent_summary=(user_agent or "")[:200] or None,
            ip_address=ip_address,
            expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self._session.add(auth_session)
        await self._session.flush()

        raw_refresh = generate_opaque_token(48)
        self._session.add(
            RefreshToken(
                session_id=auth_session.id,
                token_family_id=family_id,
                token_hash=hash_opaque_token(raw_refresh),
                expires_at=auth_session.expires_at,
            )
        )
        access_token = create_access_token(user_id=str(user.id), session_id=str(auth_session.id))
        await record_attempt(self._session, scope="login", identifier=norm_email, ip_address=ip_address, succeeded=True)
        await record_auth_event(self._session, event_type="login_succeeded", outcome="success", user_id=user.id)
        await self._session.commit()
        return user, auth_session, access_token, raw_refresh

    async def refresh_tokens(self, *, raw_refresh_token: str, ip_address: str | None) -> tuple[str, str]:
        await enforce_rate_limit(
            self._session,
            scope="refresh",
            identifier=ip_address or "global",
            ip_address=ip_address,
            max_attempts=30,
            window_minutes=5,
        )
        token_hash = hash_opaque_token(raw_refresh_token)
        now = datetime.now(UTC)
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash).with_for_update()
        current = (await self._session.execute(stmt)).scalar_one_or_none()
        if current is None:
            raise AuthenticationError("Invalid refresh token")

        if current.used_at is not None or current.revoked_at is not None:
            # Confirmed refresh token reuse -> revoke entire token family and session
            await self._session.execute(
                update(RefreshToken)
                .where(RefreshToken.token_family_id == current.token_family_id, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
            await self._session.execute(
                update(AuthSession)
                .where(AuthSession.id == current.session_id, AuthSession.revoked_at.is_(None))
                .values(revoked_at=now, revocation_reason="refresh_token_reuse_detected")
            )
            await record_auth_event(
                self._session,
                event_type="refresh_token_reuse_detected",
                outcome="revoked",
                metadata={"family_id": str(current.token_family_id)},
            )
            await self._session.commit()
            raise AuthenticationError("Refresh token reuse detected; session revoked", code="TOKEN_REUSE")

        if current.expires_at <= now:
            raise AuthenticationError("Refresh token expired")

        auth_session = (
            await self._session.execute(
                select(AuthSession).where(AuthSession.id == current.session_id).with_for_update()
            )
        ).scalar_one()
        user = (await self._session.execute(select(User).where(User.id == auth_session.user_id))).scalar_one()

        if (
            auth_session.revoked_at is not None
            or auth_session.expires_at <= now
            or user.status != AccountStatus.ACTIVE.value
            or not user.is_active
        ):
            raise AuthenticationError("Session or account is no longer active")

        new_raw = generate_opaque_token(48)
        new_token = RefreshToken(
            session_id=auth_session.id,
            token_family_id=current.token_family_id,
            token_hash=hash_opaque_token(new_raw),
            expires_at=auth_session.expires_at,
        )
        self._session.add(new_token)
        await self._session.flush()

        current.used_at = now
        current.replaced_by_id = new_token.id
        auth_session.last_activity_at = now
        access_token = create_access_token(user_id=str(user.id), session_id=str(auth_session.id))
        await record_auth_event(self._session, event_type="token_refreshed", outcome="success", user_id=user.id)
        await self._session.commit()
        return access_token, new_raw

    async def revoke_session(self, *, user_id: uuid.UUID, session_id: uuid.UUID, reason: str) -> None:
        now = datetime.now(UTC)
        res = await self._session.execute(
            update(AuthSession)
            .where(AuthSession.id == session_id, AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
            .values(revoked_at=now, revocation_reason=reason)
        )
        if res.rowcount == 0:
            raise NotFoundError("Session not found", code="SESSION_NOT_FOUND")
        await self._session.execute(
            update(RefreshToken)
            .where(RefreshToken.session_id == session_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await record_auth_event(
            self._session,
            event_type="session_revoked",
            outcome="success",
            user_id=user_id,
            metadata={"reason": reason},
        )
        await self._session.commit()

    async def revoke_all_sessions(self, *, user_id: uuid.UUID, reason: str) -> None:
        now = datetime.now(UTC)
        session_ids_stmt = select(AuthSession.id).where(
            AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None)
        )
        sids = [row[0] for row in (await self._session.execute(session_ids_stmt)).all()]
        if sids:
            await self._session.execute(
                update(AuthSession).where(AuthSession.id.in_(sids)).values(revoked_at=now, revocation_reason=reason)
            )
            await self._session.execute(
                update(RefreshToken)
                .where(RefreshToken.session_id.in_(sids), RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
        await record_auth_event(
            self._session,
            event_type="logout_all",
            outcome="success",
            user_id=user_id,
            metadata={"reason": reason},
        )
        await self._session.commit()

    async def forgot_password(self, *, email: str, ip_address: str | None) -> str:
        norm_email = _normalize_email(email)
        await enforce_rate_limit(
            self._session,
            scope="forgot_password",
            identifier=norm_email,
            ip_address=ip_address,
            max_attempts=3,
            window_minutes=15,
        )
        await record_attempt(
            self._session, scope="forgot_password", identifier=norm_email, ip_address=ip_address, succeeded=False
        )
        user = (await self._session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        if user is not None and user.status == AccountStatus.ACTIVE.value:
            now = datetime.now(UTC)
            await self._session.execute(
                update(PasswordResetToken)
                .where(
                    PasswordResetToken.user_id == user.id,
                    PasswordResetToken.consumed_at.is_(None),
                    PasswordResetToken.invalidated_at.is_(None),
                )
                .values(invalidated_at=now)
            )
            raw_token = generate_opaque_token()
            settings = get_settings()
            self._session.add(
                PasswordResetToken(
                    user_id=user.id,
                    token_hash=hash_opaque_token(raw_token),
                    expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
                )
            )
            await record_auth_event(
                self._session, event_type="password_reset_requested", outcome="success", user_id=user.id
            )
            await self._session.commit()
            await self._mailer.send_password_reset_email(
                to_email=user.email, full_name=user.full_name, token=raw_token, lang=user.preferred_language
            )
        else:
            await self._session.commit()
        return "If an active account matches that email, a password reset link has been sent."

    async def reset_password(
        self,
        *,
        raw_token: str,
        new_password: str,
        confirm_password: str,
        ip_address: str | None,
    ) -> None:
        await enforce_rate_limit(
            self._session,
            scope="reset_password",
            identifier=ip_address or "global",
            ip_address=ip_address,
            max_attempts=5,
            window_minutes=15,
        )
        if new_password != confirm_password:
            raise ValidationFailure("Password and confirmation do not match.", code="PASSWORD_MISMATCH")
        validate_password_policy(new_password)

        now = datetime.now(UTC)
        token_hash = hash_opaque_token(raw_token)
        rec = (
            await self._session.execute(
                select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash).with_for_update()
            )
        ).scalar_one_or_none()
        if rec is None or rec.consumed_at is not None or rec.invalidated_at is not None or rec.expires_at <= now:
            await record_attempt(
                self._session,
                scope="reset_password",
                identifier=ip_address or "global",
                ip_address=ip_address,
                succeeded=False,
            )
            await self._session.commit()
            raise ValidationFailure("Password reset token is invalid or expired.", code="INVALID_RESET_TOKEN")

        rec.consumed_at = now
        user = (await self._session.execute(select(User).where(User.id == rec.user_id).with_for_update())).scalar_one()
        user.password_hash = hash_password(new_password)
        user.password_changed_at = now

        await self.revoke_all_sessions(user_id=user.id, reason="password_reset_completed")
        await record_auth_event(
            self._session, event_type="password_reset_completed", outcome="success", user_id=user.id
        )
        await self._session.commit()
        await self._mailer.send_password_changed_notification(
            to_email=user.email, full_name=user.full_name, lang=user.preferred_language
        )

    async def change_password(
        self,
        *,
        user: User,
        current_password: str,
        new_password: str,
        confirm_password: str,
    ) -> None:
        if new_password != confirm_password:
            raise ValidationFailure("Password and confirmation do not match.", code="PASSWORD_MISMATCH")
        ok, _ = verify_password(current_password, user.password_hash or "")
        if not ok:
            raise AuthenticationError("Current password is incorrect.", code="INVALID_CREDENTIALS")
        validate_password_policy(new_password)

        user.password_hash = hash_password(new_password)
        user.password_changed_at = datetime.now(UTC)
        await record_auth_event(self._session, event_type="password_changed", outcome="success", user_id=user.id)
        await self._session.commit()
        await self._mailer.send_password_changed_notification(
            to_email=user.email, full_name=user.full_name, lang=user.preferred_language
        )
