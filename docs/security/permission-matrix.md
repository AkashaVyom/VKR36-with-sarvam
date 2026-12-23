# VKR36 — Permission Matrix (`51` Permissions, `134` Role Mappings)

- `PLATFORM_SUPER_ADMIN`: `platform.tenants.*`, `platform.users.*`, `platform.provisioning.manage`, `platform.audit.read`, `platform.settings.manage` (`7` permissions).
- `BUSINESS_OWNER`: All tenant operational, financial, AI, calling, and audit permissions (`38` permissions).
- `BUSINESS_ADMIN`: All tenant operational permissions except `credit.approve` and `roles.manage`.
- `MANAGER`: Products, inventory, orders, invoices, ledger/payments read, AI chat/approvals, calling read/usage, audit read.
- `ACCOUNTANT`: Profile read, products/orders read, invoices, ledger, payments, credit manage, financial reports, audit read.
- `EMPLOYEE`: Profile read, products/inventory/orders read, orders create, invoices read.
- `CUSTOMER`: `customer.catalogue.read`, `customer.orders.create`, `customer.orders.read_own`, `customer.invoices.read_own`, `customer.ledger.read_own`, `customer.profile.update_own`.
- `AI_SERVICE` / `RESTRICTED_AI_SERVICE`: Read-only catalog/inventory/tools foundations (no credentials issued in Phase 03).

