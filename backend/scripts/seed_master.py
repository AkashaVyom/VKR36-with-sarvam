"""Idempotent seed script for vkr36_master industries, roles, and RBAC permissions."""

import asyncio
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authorization.permissions import PLATFORM_PERMISSIONS, ROLE_PERMISSION_MAP, TENANT_PERMISSIONS
from app.core.constants import FEATURE_FLAG_KEYS, IndustryCode, PlatformRoleCode
from app.database.master import dispose_master_engine, get_master_session_factory
from app.models.master.models import (
    FeatureFlag,
    Industry,
    MasterPermission,
    Plan,
    PlatformRole,
    PlatformRolePermission,
)

logger = logging.getLogger("vkr36.seed.master")

APPROVED_INDUSTRIES = [
    (IndustryCode.AGRO.value, "VKR36 Agro", "Agricultural and pesticide distributors"),
    (IndustryCode.AQUA.value, "VKR36 Aqua", "Aquaculture and prawn seed distributors"),
    (IndustryCode.RETAIL.value, "VKR36 Retail", "Kirana, FMCG and wholesale distributors"),
]

FOUNDATIONAL_ROLES = [
    (PlatformRoleCode.PLATFORM_SUPER_ADMIN.value, "Platform Super Admin"),
    (PlatformRoleCode.BUSINESS_OWNER.value, "Business Owner"),
    (PlatformRoleCode.BUSINESS_ADMIN.value, "Business Admin"),
    (PlatformRoleCode.MANAGER.value, "Manager"),
    (PlatformRoleCode.ACCOUNTANT.value, "Accountant"),
    (PlatformRoleCode.EMPLOYEE.value, "Employee"),
    (PlatformRoleCode.CUSTOMER.value, "Customer"),
    (PlatformRoleCode.AI_SERVICE.value, "AI Service"),
    (PlatformRoleCode.RESTRICTED_AI_SERVICE.value, "Restricted AI Service"),
]


async def seed_master_reference_data(session: AsyncSession) -> dict[str, int]:
    """Insert approved industries, roles, permissions, and mappings using bulk reads."""
    existing_ind = {r.code: r for r in (await session.execute(select(Industry))).scalars().all()}
    inserted_industries = 0
    for code, name, desc in APPROVED_INDUSTRIES:
        if code not in existing_ind:
            session.add(Industry(code=code, name=name, description=desc))
            inserted_industries += 1

    role_map = {r.code: r for r in (await session.execute(select(PlatformRole))).scalars().all()}
    inserted_roles = 0
    for code, name in FOUNDATIONAL_ROLES:
        if code not in role_map:
            role = PlatformRole(code=code, name=name)
            session.add(role)
            role_map[code] = role
            inserted_roles += 1

    perm_map = {p.code: p for p in (await session.execute(select(MasterPermission))).scalars().all()}
    inserted_perms = 0
    for scope, codes in (("platform", PLATFORM_PERMISSIONS), ("tenant", TENANT_PERMISSIONS)):
        for pcode in codes:
            if pcode not in perm_map:
                perm = MasterPermission(code=pcode, scope=scope)
                session.add(perm)
                perm_map[pcode] = perm
                inserted_perms += 1

    await session.flush()

    existing_links = {
        (row.platform_role_id, row.permission_id)
        for row in (await session.execute(select(PlatformRolePermission))).scalars().all()
    }
    inserted_mappings = 0
    for rcode, pcodes in ROLE_PERMISSION_MAP.items():
        role = role_map.get(rcode)
        if role is None:
            continue
        for pcode in pcodes:
            perm = perm_map.get(pcode)
            if perm is None:
                continue
            pair = (role.id, perm.id)
            if pair not in existing_links:
                session.add(PlatformRolePermission(platform_role_id=role.id, permission_id=perm.id))
                existing_links.add(pair)
                inserted_mappings += 1

    existing_flags = {
        f.flag_key
        for f in (await session.execute(select(FeatureFlag).where(FeatureFlag.tenant_id.is_(None)))).scalars().all()
    }
    inserted_flags = 0
    for fkey in FEATURE_FLAG_KEYS:
        if fkey not in existing_flags:
            session.add(
                FeatureFlag(
                    flag_key=fkey,
                    tenant_id=None,
                    enabled=False,
                    description=f"Global module gate for {fkey} (disabled until module phase)",
                )
            )
            inserted_flags += 1

    pilot_plan = (await session.execute(select(Plan).where(Plan.code == "pilot_dev"))).scalar_one_or_none()
    if pilot_plan is None:
        session.add(
            Plan(
                code="pilot_dev",
                name="VKR36 Pilot / Development Plan",
                classification="pilot",
                employee_limit=25,
                enabled_modules={"onboarding": True, "employees": True},
                ai_usage_limit=0,
                calling_usage_limit=0,
            )
        )

    await session.commit()
    return {
        "industries_added": inserted_industries,
        "roles_added": inserted_roles,
        "permissions_added": inserted_perms,
        "mappings_added": inserted_mappings,
        "flags_added": inserted_flags,
    }


async def _main() -> None:
    factory = get_master_session_factory()
    async with factory() as session:
        result = await seed_master_reference_data(session)
        print("Master seed complete:", result)
    await dispose_master_engine()


if __name__ == "__main__":
    asyncio.run(_main())
