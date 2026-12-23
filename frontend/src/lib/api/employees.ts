import { apiRequest } from "./client";

interface Envelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

export interface EmployeeItem {
  membership_id: string;
  user_id: string;
  full_name: string;
  email: string;
  role_code: string;
  status: string;
  joined_at: string | null;
  created_at: string;
}

export interface InvitationItem {
  id: string;
  email: string;
  role_code: string;
  status: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface TenantProfileData {
  tenant_id: string;
  tenant_code: string;
  business_name: string;
  display_name: string;
  industry_code: string;
  industry_config: Record<string, unknown>;
  status: string;
  role_code: string;
  permissions: string[];
}

export const employeesApi = {
  listEmployees: (tenantCode: string) =>
    apiRequest<Envelope<{ employees: EmployeeItem[] }>>(`/tenants/${encodeURIComponent(tenantCode)}/employees`, {
      method: "GET",
    }),
  listInvitations: (tenantCode: string) =>
    apiRequest<Envelope<{ invitations: InvitationItem[] }>>(`/tenants/${encodeURIComponent(tenantCode)}/invitations`, {
      method: "GET",
    }),
  createInvitation: (tenantCode: string, payload: { email: string; role_code: string }) =>
    apiRequest<Envelope<{ invitation: InvitationItem }>>(`/tenants/${encodeURIComponent(tenantCode)}/invitations`, {
      method: "POST",
      body: payload,
    }),
  resendInvitation: (tenantCode: string, invitationId: string) =>
    apiRequest<Envelope<{ invitation_id: string; status: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/invitations/${encodeURIComponent(invitationId)}/resend`,
      { method: "POST" }
    ),
  revokeInvitation: (tenantCode: string, invitationId: string) =>
    apiRequest<Envelope<{ invitation_id: string; status: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/invitations/${encodeURIComponent(invitationId)}`,
      { method: "DELETE" }
    ),
  acceptInvitation: (token: string) =>
    apiRequest<Envelope<{ membership_id: string; tenant_id: string; role_code: string; status: string }>>(
      "/invitations/accept",
      { method: "POST", body: { token } }
    ),
  updateEmployeeRole: (tenantCode: string, membershipId: string, role_code: string) =>
    apiRequest<Envelope<{ membership_id: string; role_code: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/employees/${encodeURIComponent(membershipId)}/role`,
      { method: "PATCH", body: { role_code } }
    ),
  suspendEmployee: (tenantCode: string, membershipId: string) =>
    apiRequest<Envelope<{ membership_id: string; status: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/employees/${encodeURIComponent(membershipId)}/suspend`,
      { method: "POST" }
    ),
  reactivateEmployee: (tenantCode: string, membershipId: string) =>
    apiRequest<Envelope<{ membership_id: string; status: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/employees/${encodeURIComponent(membershipId)}/reactivate`,
      { method: "POST" }
    ),
  revokeEmployee: (tenantCode: string, membershipId: string) =>
    apiRequest<Envelope<{ membership_id: string; status: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/employees/${encodeURIComponent(membershipId)}`,
      { method: "DELETE" }
    ),
  getTenantProfile: (tenantCode: string) =>
    apiRequest<Envelope<TenantProfileData>>(`/tenants/${encodeURIComponent(tenantCode)}/profile`, { method: "GET" }),
  updateTenantSettings: (tenantCode: string, payload: { display_name?: string }) =>
    apiRequest<Envelope<{ tenant_code: string; display_name: string }>>(
      `/tenants/${encodeURIComponent(tenantCode)}/settings`,
      { method: "PATCH", body: payload }
    ),
  getTenantFeatures: (tenantCode: string) =>
    apiRequest<Envelope<{ features: Record<string, boolean> }>>(`/tenants/${encodeURIComponent(tenantCode)}/features`, {
      method: "GET",
    }),
};

