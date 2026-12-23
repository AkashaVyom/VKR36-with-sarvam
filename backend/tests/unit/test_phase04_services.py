"""Unit tests for Phase 04 Industry Registry, Onboarding Validation, and Lifecycle Transitions."""

import pytest

from app.core.constants import EMPLOYEE_ASSIGNABLE_ROLES, FEATURE_FLAG_KEYS, PlatformRoleCode, TenantStatus
from app.core.exceptions import ValidationFailure
from app.industries.registry import get_industry_definition, list_industry_definitions
from app.onboarding.schemas import BusinessConfigPayload, BusinessInfoPayload
from app.tenancy.lifecycle import ALLOWED_LIFECYCLE_TRANSITIONS


def test_industry_registry_returns_all_three_approved_industries():
    items = list_industry_definitions()
    codes = {item["code"] for item in items}
    assert codes == {"AGRO", "AQUA", "RETAIL"}
    for code in ("AGRO", "AQUA", "RETAIL"):
        defn = get_industry_definition(code)
        assert defn["code"] == code
        assert defn["config_version"]
        assert len(defn["default_units"]) >= 1
        assert len(defn["required_product_attributes"]) >= 1


def test_unsupported_industry_rejected():
    with pytest.raises(ValidationFailure) as exc_info:
        get_industry_definition("CRYPTO")
    assert exc_info.value.code == "UNSUPPORTED_INDUSTRY"


def test_onboarding_gstin_format_validation():
    valid = BusinessInfoPayload(legal_name="Sri Sai Agro", city="Guntur", gstin="37aabcu9603r1zm")
    assert valid.gstin == "37AABCU9603R1ZM"

    with pytest.raises(ValueError):
        BusinessInfoPayload(legal_name="Sri Sai Agro", city="Guntur", gstin="INVALID-GSTIN")


def test_business_config_defaults():
    cfg = BusinessConfigPayload()
    assert cfg.financial_year_start_month == 4
    assert cfg.currency == "INR"
    assert cfg.timezone == "Asia/Kolkata"


def test_employee_assignable_roles_exclude_owner_and_super_admin():
    assert PlatformRoleCode.BUSINESS_OWNER.value not in EMPLOYEE_ASSIGNABLE_ROLES
    assert PlatformRoleCode.PLATFORM_SUPER_ADMIN.value not in EMPLOYEE_ASSIGNABLE_ROLES
    assert PlatformRoleCode.MANAGER.value in EMPLOYEE_ASSIGNABLE_ROLES


def test_feature_flags_and_lifecycle_transitions():
    assert len(FEATURE_FLAG_KEYS) == 12
    assert TenantStatus.SUSPENDED.value in ALLOWED_LIFECYCLE_TRANSITIONS[TenantStatus.ACTIVE.value]
    assert TenantStatus.ACTIVE.value in ALLOWED_LIFECYCLE_TRANSITIONS[TenantStatus.SUSPENDED.value]
    assert ALLOWED_LIFECYCLE_TRANSITIONS[TenantStatus.ARCHIVED.value] == set()
