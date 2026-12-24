const ROLE_NAMES: Record<string, string> = {
  business_owner: "Owner",
  owner: "Owner",
  business_admin: "Admin",
  manager: "Manager",
  accountant: "Accountant",
  employee: "Staff",
  customer: "Customer",
};

/** A role as people say it. Unknown roles are shown as they are. */
export function roleName(code: string): string {
  return ROLE_NAMES[code.toLowerCase()] ?? code.replaceAll("_", " ");
}

const STATUS_NAMES: Record<string, string> = {
  active: "Active",
  completed: "Ready",
  suspended: "Suspended",
  archived: "Archived",
  failed: "Failed",
  pending: "Waiting",
  queued: "Waiting",
  provisioning: "Being created",
  accepted: "Joined",
  revoked: "Cancelled",
  expired: "Expired",
  pending_verification: "Email not confirmed",
};

/** A status as people say it. Unknown ones are shown as they are. */
export function statusName(code: string): string {
  return STATUS_NAMES[code.toLowerCase()] ?? code.replaceAll("_", " ");
}
