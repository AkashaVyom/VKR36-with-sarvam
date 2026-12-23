import { apiRequest } from "./client";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  status: "pending_verification" | "active" | "suspended" | "disabled";
  preferred_language: string;
  email_verified_at: string | null;
  last_login_at: string | null;
  platform_roles: string[];
}

export interface WorkspaceMembershipItem {
  id: string;
  tenant_uuid: string;
  name: string;
  industry: string;
  role: string;
  status: string;
}

export interface ActiveWorkspaceContext {
  tenant_code: string;
  business_name: string;
  role: string;
  permissions: string[];
}

export interface AuthSessionItem {
  id: string;
  is_current: boolean;
  user_agent_summary: string | null;
  ip_address: string | null;
  active_tenant_id: string | null;
  created_at: string;
  last_activity_at: string;
  expires_at: string;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

export const authApi = {
  register: (payload: {
    full_name: string;
    email: string;
    mobile_number?: string;
    password: string;
    confirm_password: string;
    preferred_language: string;
    accept_terms: boolean;
  }) => apiRequest<Envelope<{ message: string }>>("/auth/register", { method: "POST", body: payload }),

  verifyEmail: (token: string) =>
    apiRequest<Envelope<{ message: string }>>("/auth/verify-email", { method: "POST", body: { token } }),

  resendVerification: (email: string) =>
    apiRequest<Envelope<{ message: string }>>("/auth/resend-verification", { method: "POST", body: { email } }),

  login: (payload: { email: string; password: string; remember_me: boolean }) =>
    apiRequest<Envelope<{ user: AuthUser; session_id: string }>>("/auth/login", { method: "POST", body: payload }),

  logout: () => apiRequest<Envelope<{ logged_out: boolean }>>("/auth/logout", { method: "POST" }),

  logoutAll: () => apiRequest<Envelope<{ logged_out_all: boolean }>>("/auth/logout-all", { method: "POST" }),

  me: () => apiRequest<Envelope<AuthUser>>("/auth/me", { method: "GET" }),

  forgotPassword: (email: string) =>
    apiRequest<Envelope<{ message: string }>>("/auth/forgot-password", { method: "POST", body: { email } }),

  resetPassword: (payload: { token: string; new_password: string; confirm_password: string }) =>
    apiRequest<Envelope<{ message: string }>>("/auth/reset-password", { method: "POST", body: payload }),

  changePassword: (payload: { current_password: string; new_password: string; confirm_password: string }) =>
    apiRequest<Envelope<{ message: string }>>("/auth/change-password", { method: "POST", body: payload }),

  listSessions: () => apiRequest<Envelope<{ sessions: AuthSessionItem[] }>>("/auth/sessions", { method: "GET" }),

  revokeSession: (sessionId: string) =>
    apiRequest<Envelope<{ revoked: boolean }>>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" }),

  listWorkspaces: () =>
    apiRequest<Envelope<{ workspaces: WorkspaceMembershipItem[] }>>("/auth/workspaces", { method: "GET" }),

  selectWorkspace: (tenant_code: string) =>
    apiRequest<Envelope<ActiveWorkspaceContext>>("/auth/select-workspace", {
      method: "POST",
      body: { tenant_code },
    }),

  workspaceContext: () =>
    apiRequest<Envelope<{ workspace: ActiveWorkspaceContext | null }>>("/auth/workspace-context", { method: "GET" }),
};

