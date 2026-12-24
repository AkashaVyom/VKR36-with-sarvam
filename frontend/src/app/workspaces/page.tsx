"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Search, ArrowRight, Plus, LogOut } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/feedback/FeedbackStates";
import { authApi, type WorkspaceMembershipItem } from "@/lib/api/auth";
import { employeesApi } from "@/lib/api/employees";
import { ApiClientError, isDemoModeEnabled } from "@/lib/api/client";
import { roleName, statusName } from "@/config/roles";
import { getIndustryConfig } from "@/config/industries";
import { useAuth } from "@/providers/AuthProvider";

function WorkspacesInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite_token");
  const { user, setWorkspace, logout } = useAuth();
  const [query, setQuery] = useState("");
  const [workspaces, setWorkspaces] = useState<WorkspaceMembershipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await authApi.listWorkspaces();
        if (active) setWorkspaces(res.data.workspaces);
      } catch (err) {
        if (active) setErrorMsg(err instanceof ApiClientError ? err.message : "Your businesses could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return workspaces.filter(
      (w) =>
        w.name.toLowerCase().includes(query.toLowerCase()) ||
        w.id.toLowerCase().includes(query.toLowerCase()) ||
        w.industry.toLowerCase().includes(query.toLowerCase()),
    );
  }, [workspaces, query]);

  const handleSelect = async (tenantCode: string, targetPath: string) => {
    setErrorMsg(null);
    setWorkspace(null);
    try {
      const res = await authApi.selectWorkspace(tenantCode);
      setWorkspace(res.data);
      router.push(targetPath);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "You can’t open this business.");
    }
  };

  const handleAcceptInvite = async () => {
    if (!inviteToken) return;
    setAcceptingInvite(true);
    setErrorMsg(null);
    try {
      await employeesApi.acceptInvitation(inviteToken);
      setInviteMsg("You’ve joined. The business is in your list below.");
      const res = await authApi.listWorkspaces();
      setWorkspaces(res.data.workspaces);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to accept invitation.");
    } finally {
      setAcceptingInvite(false);
    }
  };

  return (
    <AuthLayout wide maxWidth="max-w-4xl">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Choose a business</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Signed in as <strong>{user?.full_name}</strong> ({user?.email})
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/onboarding" className={buttonClass({ variant: "accent", size: "sm" })}>
              <Plus className="h-4 w-4" /> Add business
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-light-outline" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, code or trade"
            className="pl-9"
          />
        </div>

        {inviteToken && !inviteMsg && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent-brand/40 bg-accent-brand/5 p-3 text-xs">
            <span>You’ve been invited to join a business.</span>
            <Button size="sm" onClick={handleAcceptInvite} disabled={acceptingInvite}>
              {acceptingInvite ? "Accepting…" : "Accept"}
            </Button>
          </div>
        )}
        {inviteMsg && (
          <div
            role="status"
            className="rounded-md bg-light-success-container p-3 text-sm text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container"
          >
            {inviteMsg}
          </div>
        )}
        {errorMsg && <ErrorState title="That didn’t work" description={errorMsg} />}

        {!loading && filtered.length === 0 ? (
          <EmptyState title="No businesses yet" description="Add your business, or ask the owner to invite you." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((ws) => (
              <Card key={ws.id} className="transition-colors hover:border-accent-brand">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-light-primary-container text-primary-brand dark:bg-dark-primary-container dark:text-dark-primary">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-semibold">{ws.name}</h2>
                        <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ws.id}
                        </p>
                      </div>
                    </div>
                    <Badge tone={ws.status === "active" ? "success" : "warning"}>{statusName(ws.status)}</Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone="primary">{getIndustryConfig(ws.industry.toLowerCase()).name}</Badge>
                    <Badge tone="neutral">{roleName(ws.role)}</Badge>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {isDemoModeEnabled() ? (
                      <button
                        type="button"
                        onClick={() => handleSelect(ws.id, `/customer/${ws.id}/dashboard`)}
                        className="min-h-9 text-[13px] font-medium text-accent-brand hover:underline"
                      >
                        Dealer portal
                      </button>
                    ) : (
                      <span />
                    )}
                    <Button size="sm" onClick={() => handleSelect(ws.id, `/workspace/${ws.id}/dashboard`)}>
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AuthLayout>
  );
}

export default function WorkspacesPage() {
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <WorkspacesInner />
      </Suspense>
    </AuthGuard>
  );
}
