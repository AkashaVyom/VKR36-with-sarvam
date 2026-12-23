import { apiRequest } from "./client";

export interface OnboardingDraftItem {
  id: string;
  current_stage: number;
  status: string;
  version: number;
  business_info: Record<string, unknown>;
  industry_code: string | null;
  business_config: Record<string, unknown>;
  tenant_id: string | null;
  provisioning_job_id: string | null;
  expires_at: string;
  updated_at: string;
}

export interface ProvisioningJobStatus {
  job: {
    id: string;
    tenant_id: string;
    tenant_code: string;
    business_name: string;
    industry_code: string;
    tenant_status: string;
    state: string;
    current_stage: string;
    progress_pct: number;
    attempts: number;
    last_error_code: string | null;
    last_error_message: string | null;
  };
  events: {
    id: string;
    stage: string;
    status: string;
    message: string;
    created_at: string;
  }[];
}

interface Envelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

export const onboardingApi = {
  createDraft: (payload?: {
    business_info?: Record<string, unknown>;
    industry_code?: string;
    business_config?: Record<string, unknown>;
  }) => apiRequest<Envelope<{ draft: OnboardingDraftItem }>>("/onboarding/drafts", { method: "POST", body: payload || {} }),

  listDrafts: () => apiRequest<Envelope<{ drafts: OnboardingDraftItem[] }>>("/onboarding/drafts", { method: "GET" }),

  getDraft: (draftId: string) =>
    apiRequest<Envelope<{ draft: OnboardingDraftItem }>>(`/onboarding/drafts/${encodeURIComponent(draftId)}`, {
      method: "GET",
    }),

  updateDraft: (
    draftId: string,
    payload: {
      version: number;
      current_stage?: number;
      business_info?: Record<string, unknown>;
      industry_code?: string;
      business_config?: Record<string, unknown>;
    }
  ) =>
    apiRequest<Envelope<{ draft: OnboardingDraftItem }>>(`/onboarding/drafts/${encodeURIComponent(draftId)}`, {
      method: "PATCH",
      body: payload,
    }),

  validateDraft: (draftId: string) =>
    apiRequest<Envelope<{ valid: boolean; issues: string[] }>>(
      `/onboarding/drafts/${encodeURIComponent(draftId)}/validate`,
      { method: "POST" }
    ),

  submitDraft: (draftId: string, idempotency_key?: string) =>
    apiRequest<
      Envelope<{
        draft: OnboardingDraftItem;
        job: { id: string; state: string; current_stage: string; progress_pct: number };
      }>
    >(`/onboarding/drafts/${encodeURIComponent(draftId)}/submit`, { method: "POST", body: { idempotency_key } }),

  getJobStatus: (jobId: string) =>
    apiRequest<Envelope<ProvisioningJobStatus>>(`/onboarding/jobs/${encodeURIComponent(jobId)}`, { method: "GET" }),

  listIndustries: () =>
    apiRequest<Envelope<{ industries: Record<string, unknown>[] }>>("/industries", { method: "GET" }),
};

