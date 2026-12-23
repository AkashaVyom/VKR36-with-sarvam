"""VKR36 core constants and approved enumerations."""

from enum import StrEnum


class IndustryCode(StrEnum):
    AGRO = "AGRO"
    AQUA = "AQUA"
    RETAIL = "RETAIL"


class TenantStatus(StrEnum):
    PENDING = "pending"
    PROVISIONING = "provisioning"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    FAILED = "failed"
    ARCHIVED = "archived"


class ProvisioningState(StrEnum):
    PENDING = "pending"
    QUEUED = "queued"
    VALIDATING = "validating"
    PROVISIONING = "provisioning"
    MIGRATING = "migrating"
    INITIALIZING = "initializing"
    VERIFYING = "verifying"
    COMPLETED = "completed"
    ACTIVE = "active"
    FAILED = "failed"
    RETRY_PENDING = "retry_pending"
    CANCELLED = "cancelled"


class AccountStatus(StrEnum):
    PENDING_VERIFICATION = "pending_verification"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    DISABLED = "disabled"


class PlatformRoleCode(StrEnum):
    PLATFORM_SUPER_ADMIN = "platform_super_admin"
    BUSINESS_OWNER = "business_owner"
    BUSINESS_ADMIN = "business_admin"
    MANAGER = "manager"
    ACCOUNTANT = "accountant"
    EMPLOYEE = "employee"
    CUSTOMER = "customer"
    AI_SERVICE = "ai_service"
    RESTRICTED_AI_SERVICE = "restricted_ai_service"


EMPLOYEE_ASSIGNABLE_ROLES: tuple[str, ...] = (
    PlatformRoleCode.BUSINESS_ADMIN.value,
    PlatformRoleCode.MANAGER.value,
    PlatformRoleCode.ACCOUNTANT.value,
    PlatformRoleCode.EMPLOYEE.value,
)

FEATURE_FLAG_KEYS: tuple[str, ...] = (
    "products_enabled",
    "inventory_enabled",
    "suppliers_enabled",
    "purchases_enabled",
    "orders_enabled",
    "billing_enabled",
    "ledger_enabled",
    "analytics_enabled",
    "ai_enabled",
    "rag_enabled",
    "calling_enabled",
    "customer_portal_enabled",
)

SAFE_DB_IDENTIFIER_PATTERN = r"^[a-z][a-z0-9_]{2,48}$"
