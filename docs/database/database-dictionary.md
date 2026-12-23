# VKR36 — Database Dictionary (Phase 02)

- **Primary Keys:** UUID (`Uuid(as_uuid=True)`), generated via `uuid.uuid4`.
- **Timestamps:** UTC timezone-aware `DateTime(timezone=True)`.
- **Naming Conventions:** Explicit `ix_`, `uq_`, `ck_`, `fk_`, `pk_` constraints via `MasterBase` / `TenantBase`.
- **Monetary Values (Future):** `NUMERIC(14, 2)` (never floating point).
- **Cross-DB Boundary:** `user_roles.central_user_id` stores the UUID from `vkr36_master.users.id` without a cross-database foreign key.

