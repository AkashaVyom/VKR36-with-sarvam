export type IndustryKey = "agro" | "aqua" | "retail";

export type LocaleCode = "en" | "te" | "hi";

export type UserRole =
  | "platform_super_admin"
  | "owner"
  | "manager"
  | "sales"
  | "accountant"
  | "warehouse"
  | "customer";

export interface WorkspaceSummary {
  id: string;
  name: string;
  industry: IndustryKey;
  role: UserRole;
  status: "active" | "provisioning" | "suspended";
  city: string;
  gstin: string;
  dbName: string;
  lastActiveAt: string;
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "neutral";
  tone?: "default" | "success" | "warning" | "error";
}

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

