"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { ErrorState } from "@/components/feedback/FeedbackStates";
import { Skeleton } from "@/components/ui/Skeleton";
import { commerceApi, type CommerceApi } from "@/lib/api/commerce";
import { employeesApi } from "@/lib/api/employees";
import { useAuth } from "@/providers/AuthProvider";

export const MUTED = "text-light-on-surface-variant dark:text-dark-on-surface-variant";
export const BORDER = "border-light-outline-variant dark:border-dark-outline-variant";

export const PANEL = "bg-light-surface-container-lowest dark:bg-dark-surface-container-low";

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/** A random key that lets the server recognise a repeated save. */
export function newKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function qty(value: string | number): string {
  return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 3 });
}

export function day(value: string | null): string {
  if (!value) return "—";
  return new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Load once, with a `reload` for after a change. Late answers from an earlier load are ignored. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    load()
      .then((value) => {
        if (!live) return;
        setData(value);
        setError(null);
      })
      .catch((e: unknown) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [load, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}

export function Loaded({
  state,
  children,
}: {
  state: { data: unknown; error: string | null; reload: () => void };
  children: React.ReactNode;
}) {
  if (state.error) return <ErrorState description={state.error} onRetry={state.reload} />;
  if (state.data === null) return <Skeleton className="h-40 w-full" />;
  return <>{children}</>;
}

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={className ? `block ${className}` : "block"}>
      <span className="mb-1.5 block text-[13px] font-medium">{label}</span>
      {children}
    </label>
  );
}

const NOTICE = {
  error:
    "bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container",
  success:
    "bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container",
  info: "bg-light-accent-container text-light-on-accent-container dark:bg-dark-accent-container dark:text-dark-on-accent-container",
};

export function Notice({ tone, children }: { tone: keyof typeof NOTICE; children: React.ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-md p-3.5 text-sm ${NOTICE[tone]}`}>
      {children}
    </div>
  );
}

export function PageHead({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className={`mt-1 text-[15px] ${MUTED}`}>{hint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

interface Business {
  code: string;
  name: string;
  industry: string;
  api: CommerceApi;
  can: (permission: string) => boolean;
}
const BusinessContext = createContext<Business | null>(null);

export function useBusiness(): Business {
  const value = useContext(BusinessContext);
  if (!value) throw new Error("useBusiness must be used inside LiveShell");
  return value;
}

/** Workspace frame for screens backed by real data: loads the business and the user's permissions first. */
export function LiveShell({ workspaceId, children }: { workspaceId: string; children: React.ReactNode }) {
  const { status } = useAuth();
  const load = useCallback(
    () =>
      status === "authenticated"
        ? employeesApi.getTenantProfile(workspaceId).then((r) => r.data)
        : new Promise<never>(() => {}),
    [workspaceId, status],
  );
  const profile = useLoad(load);
  const business = useMemo<Business | null>(() => {
    if (!profile.data) return null;
    const permissions = new Set(profile.data.permissions);
    return {
      code: workspaceId,
      name: profile.data.display_name,
      industry: profile.data.industry_code.toLowerCase(),
      api: commerceApi(workspaceId),
      can: (p) => permissions.has(p),
    };
  }, [profile.data, workspaceId]);
  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={business?.industry} workspaceName={business?.name}>
      <Loaded state={profile}>
        {business && (
          <BusinessContext.Provider value={business}>
            <div className="space-y-5 sm:space-y-6">{children}</div>
          </BusinessContext.Provider>
        )}
      </Loaded>
    </WorkspaceLayout>
  );
}
