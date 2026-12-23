import type { UserRole } from "@/types";

export type Permission =
  | "workspace:view"
  | "products:manage"
  | "inventory:adjust"
  | "orders:manage"
  | "ledger:manage"
  | "ai:approve"
  | "calling:configure"
  | "platform:admin"
  | "settings:manage";

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  platform_super_admin: ["platform:admin", "workspace:view"],
  owner: [
    "workspace:view",
    "products:manage",
    "inventory:adjust",
    "orders:manage",
    "ledger:manage",
    "ai:approve",
    "calling:configure",
    "settings:manage",
  ],
  manager: [
    "workspace:view",
    "products:manage",
    "inventory:adjust",
    "orders:manage",
    "ledger:manage",
    "ai:approve",
    "calling:configure",
  ],
  sales: ["workspace:view", "orders:manage"],
  accountant: ["workspace:view", "ledger:manage", "orders:manage"],
  warehouse: ["workspace:view", "inventory:adjust", "products:manage"],
  customer: [],
};

/**
 * UI presentation helper only. Authoritative RBAC is enforced by the FastAPI backend.
 */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

