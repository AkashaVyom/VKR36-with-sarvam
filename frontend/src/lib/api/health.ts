import { apiRequest } from "./client";

export interface BackendEnvelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

export interface HealthLivePayload {
  status: string;
}

export interface HealthReadyPayload {
  status: string;
  master_database: string;
}

export interface SystemVersionPayload {
  name: string;
  version: string;
  environment: string;
  api_prefix: string;
}

export async function fetchBackendLiveness(): Promise<BackendEnvelope<HealthLivePayload>> {
  return apiRequest<BackendEnvelope<HealthLivePayload>>("/health/live");
}

export async function fetchBackendReadiness(): Promise<BackendEnvelope<HealthReadyPayload>> {
  return apiRequest<BackendEnvelope<HealthReadyPayload>>("/health/ready");
}

export async function fetchBackendVersion(): Promise<BackendEnvelope<SystemVersionPayload>> {
  return apiRequest<BackendEnvelope<SystemVersionPayload>>("/system/version");
}

