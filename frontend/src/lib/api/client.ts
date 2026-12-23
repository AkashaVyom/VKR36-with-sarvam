import type { ApiErrorPayload } from "@/types";

const DEFAULT_API_BASE = "/api/v1";

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE;
}

export function isDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_DEMO_DATA === "true";
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = payload.status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function coordinatedRefresh(baseUrl: string): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = (async () => {
    try {
      const headers = new Headers({ Accept: "application/json" });
      const csrf = readCookie("vkr36_csrf");
      if (csrf) headers.set("X-CSRF-Token", csrf);
      const res = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  tenantId?: string;
  skipAuthRefresh?: boolean;
}

/**
 * Central API client for VKR36 FastAPI backend (/api/v1).
 * Uses same-origin HttpOnly cookies + X-CSRF-Token double-submit header.
 * Never stores tokens in localStorage or sessionStorage.
 */
export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { body, tenantId, headers, skipAuthRefresh = false, ...rest } = options;
  const baseUrl = getApiBaseUrl().replace(/\/$/, "");
  const normalizedPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${normalizedPath}`;
  const method = (rest.method || "GET").toUpperCase();

  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (tenantId) {
    requestHeaders.set("X-Tenant-Context", tenantId);
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = readCookie("vkr36_csrf");
    if (csrf) requestHeaders.set("X-CSRF-Token", csrf);
  }

  let response = await fetch(url, {
    ...rest,
    method,
    credentials: "include",
    cache: "no-store",
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !normalizedPath.startsWith("/auth/login") &&
    !normalizedPath.startsWith("/auth/refresh")
  ) {
    const refreshed = await coordinatedRefresh(baseUrl);
    if (refreshed) {
      const retryHeaders = new Headers(requestHeaders);
      const nextCsrf = readCookie("vkr36_csrf");
      if (nextCsrf && !["GET", "HEAD", "OPTIONS"].includes(method)) {
        retryHeaders.set("X-CSRF-Token", nextCsrf);
      }
      response = await fetch(url, {
        ...rest,
        method,
        credentials: "include",
        cache: "no-store",
        headers: retryHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    }
  }

  if (!response.ok) {
    let errorPayload: ApiErrorPayload = {
      status: response.status,
      code: "HTTP_ERROR",
      message: `Request failed with status ${response.status}`,
    };
    try {
      const parsed = (await response.json()) as {
        error?: { code?: string; message?: string; details?: Record<string, unknown> };
        code?: string;
        message?: string;
      };
      errorPayload = {
        status: response.status,
        code: parsed.error?.code ?? parsed.code ?? "HTTP_ERROR",
        message: parsed.error?.message ?? parsed.message ?? errorPayload.message,
        details: parsed.error?.details,
      };
    } catch {
      // Non-JSON error body
    }
    throw new ApiClientError(errorPayload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
