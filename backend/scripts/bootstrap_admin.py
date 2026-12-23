"""Secure internal Platform Super Admin bootstrap CLI (no hardcoded passwords)."""

import argparse
import asyncio
import getpass
from datetime import UTC, datetime

from sqlalchemy import select

from app.auth.audit import record_auth_event
from app.auth.password import hash_password
from app.core.constants import AccountStatus, PlatformRoleCode
from app.database.master import dispose_master_engine, get_master_session_factory
from app.models.master.models import PlatformRole, User, UserPlatformRole


async def bootstrap_super_admin(*, email: str, full_name: str, password: str) -> None:
    norm_email = email.strip().lower()
    factory = get_master_session_factory()
    async with factory() as session:
        role = (
            await session.execute(
                select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.PLATFORM_SUPER_ADMIN.value)
            )
        ).scalar_one_or_none()
        if role is None:
            raise RuntimeError("PLATFORM_SUPER_ADMIN role not seeded. Run scripts/seed_master.py first.")

        user = (await session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        if user is None:
            user = User(
                email=norm_email,
                full_name=full_name.strip(),
                password_hash=hash_password(password),
                status=AccountStatus.ACTIVE.value,
                email_verified_at=datetime.now(UTC),
                is_active=True,
            )
            session.add(user)
            await session.flush()

        existing_link = (
            await session.execute(
                select(UserPlatformRole).where(
                    UserPlatformRole.user_id == user.id,
                    UserPlatformRole.platform_role_id == role.id,
                )
            )
        ).scalar_one_or_none()
        if existing_link is not None:
            print(f"User {norm_email} already holds {role.code}.")
            return

        session.add(UserPlatformRole(user_id=user.id, platform_role_id=role.id))
        await record_auth_event(
            session,
            event_type="privileged_role_assigned",
            outcome="success",
            user_id=user.id,
            metadata={"role": role.code},
        )
        await session.commit()
        print(f"Bootstrapped Platform Super Admin: {norm_email}")
    await dispose_master_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Bootstrap Platform Super Admin")
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True)
    args = parser.parse_args()
    pwd = getpass.getpass("Enter strong password (>=12 chars): ")
    confirm = getpass.getpass("Confirm password: ")
    if pwd != confirm:
        raise SystemExit("Passwords do not match.")
    asyncio.run(bootstrap_super_admin(email=args.email, full_name=args.name, password=pwd))


if __name__ == "__main__":
    main()
