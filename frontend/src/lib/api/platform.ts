import { apiRequest } from "./client";

interface Envelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

export interface PlatformOverview {
  tenants: { total: number; active: number; suspended: number; provisioning: number; failed: number; archived: number };
  users: { total: number; active: number; pending_verification: number; suspended: number };
  provisioning: { total_jobs: number; completed: number; failed: number; queued: number };
  capacity: { max_provisioned_tenants: number; used_slots: number; remaining_slots: number; provisioning_enabled: boolean };
  industries_count: number;
  ai_usage: { status: string; message: string };
  calling_usage: { status: string; message: string };
}

export interface PlatformTenantSummary {
  id: string;
  tenant_code: string;
  business_name: string;
  display_name: string;
  industry_code: string;
  status: string;
  provisioning_status: string;
  db_name: string | null;
  db_active: boolean;
  schema_version: string | null;
  active_members: number;
  created_at: string;
  activated_at: string | null;
}

export interface PlatformProvisioningJob {
  id: string;
  tenant_id: string;
  tenant_code: string;
  business_name: string;
  state: string;
  current_stage: string;
  progress_pct: number;
  attempts: number;
  last_error_code: string | null;
  last_error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface PlatformUserItem {
  id: string;
  full_name: string;
  email: string;
  status: string;
  email_verified: boolean;
  preferred_language: string;
  last_login_at: string | null;
  created_at: string;
}

export interface PlatformAuditLogItem {
  id: string;
  actor_user_id: string | null;
  actor_email: string | null;
  tenant_id: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface FeatureFlagItem {
  id: string;
  key: string;
  name: string;
  description: string | null;
  default_enabled: boolean;
}

export const platformApi = {
  getOverview: () => apiRequest<Envelope<PlatformOverview>>("/platform/overview", { method: "GET" }),
  getHealth: () => apiRequest<Envelope<Record<string, unknown>>>("/platform/health", { method: "GET" }),
  getUsage: () =>
    apiRequest<Envelope<{ databases: { db_name: string; size_bytes: number }[]; metrics: unknown[] }>>(
      "/platform/usage",
      { method: "GET" }
    ),
  getAudit: (limit = 100) =>
    apiRequest<Envelope<{ logs: PlatformAuditLogItem[] }>>(`/platform/audit?limit=${limit}`, { method: "GET" }),
  listTenants: () => apiRequest<Envelope<{ tenants: PlatformTenantSummary[] }>>("/platform/tenants", { method: "GET" }),
  getTenantDetail: (tenantId: string) =>
    apiRequest<Envelope<{ tenant: Record<string, unknown> }>>(`/platform/tenants/${encodeURIComponent(tenantId)}`, {
      method: "GET",
    }),
  suspendTenant: (tenantId: string, reason?: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/platform/tenants/${encodeURIComponent(tenantId)}/suspend`, {
      method: "POST",
      body: { reason },
    }),
  reactivateTenant: (tenantId: string, reason?: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(
      `/platform/tenants/${encodeURIComponent(tenantId)}/reactivate`,
      { method: "POST", body: { reason } }
    ),
  archiveTenant: (tenantId: string, reason?: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/platform/tenants/${encodeURIComponent(tenantId)}/archive`, {
      method: "POST",
      body: { reason },
    }),
  listProvisioningJobs: () =>
    apiRequest<Envelope<{ jobs: PlatformProvisioningJob[] }>>("/platform/provisioning/jobs", { method: "GET" }),
  retryProvisioningJob: (jobId: string) =>
    apiRequest<Envelope<{ job_id: string; state: string }>>(
      `/platform/provisioning/jobs/${encodeURIComponent(jobId)}/retry`,
      { method: "POST" }
    ),
  listUsers: () => apiRequest<Envelope<{ users: PlatformUserItem[] }>>("/platform/users", { method: "GET" }),
  suspendUser: (userId: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/platform/users/${encodeURIComponent(userId)}/suspend`, {
      method: "POST",
    }),
  reactivateUser: (userId: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/platform/users/${encodeURIComponent(userId)}/reactivate`, {
      method: "POST",
    }),
  listMigrations: () =>
    apiRequest<Envelope<{ databases: Record<string, unknown>[]; runs: Record<string, unknown>[] }>>(
      "/platform/migrations",
      { method: "GET" }
    ),
  upgradeMigration: (tenantId: string, target_revision = "head") =>
    apiRequest<Envelope<{ run_id: string; status: string; to_revision: string }>>(
      `/platform/migrations/${encodeURIComponent(tenantId)}/upgrade`,
      { method: "POST", body: { target_revision } }
    ),
  listIndustries: () =>
    apiRequest<Envelope<{ industries: Record<string, unknown>[] }>>("/platform/industries", { method: "GET" }),
  listFeatureFlags: () =>
    apiRequest<Envelope<{ feature_flags: FeatureFlagItem[] }>>("/platform/feature-flags", { method: "GET" }),
  updateGlobalFlag: (flagKey: string, enabled: boolean) =>
    apiRequest<Envelope<{ key: string; default_enabled: boolean }>>(
      `/platform/feature-flags/${encodeURIComponent(flagKey)}`,
      { method: "PATCH", body: { enabled } }
    ),
};

