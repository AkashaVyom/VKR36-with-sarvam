"""Approved RBAC permission catalogue and role-to-permission mappings."""

from app.core.constants import PlatformRoleCode

PLATFORM_PERMISSIONS: tuple[str, ...] = (
    "platform.tenants.read",
    "platform.tenants.manage",
    "platform.users.read",
    "platform.users.manage",
    "platform.provisioning.manage",
    "platform.audit.read",
    "platform.settings.manage",
)

TENANT_PERMISSIONS: tuple[str, ...] = (
    # Business administration
    "business.profile.read",
    "business.profile.update",
    "business.settings.manage",
    "employees.read",
    "employees.manage",
    "roles.read",
    "roles.manage",
    # Product & inventory
    "products.read",
    "products.create",
    "products.update",
    "products.archive",
    "inventory.read",
    "inventory.adjust",
    "inventory.approve",
    # Trading partners & purchases
    "customers.read",
    "customers.manage",
    "suppliers.read",
    "suppliers.manage",
    "purchases.read",
    "purchases.create",
    "purchases.reverse",
    # Orders & billing
    "orders.read",
    "orders.create",
    "orders.update",
    "orders.approve",
    "orders.cancel",
    "invoices.read",
    "invoices.create",
    "invoices.manage",
    # Financial
    "ledger.read",
    "payments.read",
    "payments.record",
    "credit.manage",
    "credit.approve",
    "reports.financial.read",
    # AI & Calling
    "ai.chat",
    "ai.tools.read",
    "ai.approvals.manage",
    "ai.settings.manage",
    "calling.read",
    "calling.configure",
    "calling.initiate",
    "calling.approve",
    "calling.usage.read",
    # Customer portal
    "customer.catalogue.read",
    "customer.orders.create",
    "customer.orders.read_own",
    "customer.invoices.read_own",
    "customer.ledger.read_own",
    "customer.profile.update_own",
    # Audit
    "audit.read",
)

ROLE_PERMISSION_MAP: dict[str, frozenset[str]] = {
    PlatformRoleCode.PLATFORM_SUPER_ADMIN.value: frozenset(PLATFORM_PERMISSIONS),
    PlatformRoleCode.BUSINESS_OWNER.value: frozenset(p for p in TENANT_PERMISSIONS if not p.startswith("customer.")),
    PlatformRoleCode.BUSINESS_ADMIN.value: frozenset(
        p for p in TENANT_PERMISSIONS if not p.startswith("customer.") and p not in {"credit.approve", "roles.manage"}
    ),
    PlatformRoleCode.MANAGER.value: frozenset(
        {
            "business.profile.read",
            "employees.read",
            "products.read",
            "products.create",
            "products.update",
            "inventory.read",
            "inventory.adjust",
            "inventory.approve",
            "customers.read",
            "customers.manage",
            "suppliers.read",
            "suppliers.manage",
            "purchases.read",
            "purchases.create",
            "purchases.reverse",
            "orders.read",
            "orders.create",
            "orders.update",
            "orders.approve",
            "invoices.read",
            "invoices.create",
            "ledger.read",
            "payments.read",
            "payments.record",
            "ai.chat",
            "ai.tools.read",
            "ai.approvals.manage",
            "calling.read",
            "calling.usage.read",
            "audit.read",
        }
    ),
    PlatformRoleCode.ACCOUNTANT.value: frozenset(
        {
            "business.profile.read",
            "products.read",
            "inventory.read",
            "customers.read",
            "suppliers.read",
            "purchases.read",
            "orders.read",
            "invoices.read",
            "invoices.create",
            "invoices.manage",
            "ledger.read",
            "payments.read",
            "payments.record",
            "credit.manage",
            "reports.financial.read",
            "audit.read",
        }
    ),
    PlatformRoleCode.EMPLOYEE.value: frozenset(
        {
            "business.profile.read",
            "products.read",
            "inventory.read",
            "customers.read",
            "customers.manage",
            "orders.read",
            "orders.create",
            "invoices.read",
        }
    ),
    PlatformRoleCode.CUSTOMER.value: frozenset(
        {
            "customer.catalogue.read",
            "customer.orders.create",
            "customer.orders.read_own",
            "customer.invoices.read_own",
            "customer.ledger.read_own",
            "customer.profile.update_own",
        }
    ),
    PlatformRoleCode.AI_SERVICE.value: frozenset({"products.read", "inventory.read", "orders.read", "ai.tools.read"}),
    PlatformRoleCode.RESTRICTED_AI_SERVICE.value: frozenset({"products.read", "inventory.read", "ai.tools.read"}),
}


def get_permissions_for_role(role_code: str) -> frozenset[str]:
    return ROLE_PERMISSION_MAP.get(role_code, frozenset())
