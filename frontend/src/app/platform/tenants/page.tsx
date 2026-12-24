"use client";

import React, { useCallback, useEffect, useState } from "react";
import { statusName } from "@/config/roles";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ApiClientError } from "@/lib/api/client";
import { platformApi, type PlatformTenantSummary } from "@/lib/api/platform";

export default function PlatformTenantsPage() {
  const [tenants, setTenants] = useState<PlatformTenantSummary[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await platformApi.listTenants();
      setTenants(res.data.tenants);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The businesses could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Lifecycle update failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Businesses</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Suspend, reactivate or archive a business.
          </p>
        </div>
        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
          >
            {errorMsg}
          </div>
        )}
        <Card>
          <CardHeader>
            <CardTitle>All businesses ({tenants.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Code</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Business</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Industry</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Database</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Status</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Members</th>
                  <th className="whitespace-nowrap py-2 text-[13px] font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                  >
                    <td className="py-2.5 pr-4 font-mono">{t.tenant_code}</td>
                    <td className="py-2.5 pr-4 font-medium">{t.business_name}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone="primary">{t.industry_code}</Badge>
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{t.db_name || "—"}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={t.status === "active" ? "success" : t.status === "suspended" ? "warning" : "error"}>
                        {statusName(t.status)}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4">{t.active_members}</td>
                    <td className="flex flex-wrap gap-1.5 py-2.5">
                      {t.status === "active" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === t.id}
                          onClick={() => act(t.id, () => platformApi.suspendTenant(t.id, "Suspended via Super Admin"))}
                        >
                          Suspend
                        </Button>
                      )}
                      {t.status === "suspended" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === t.id}
                          onClick={() =>
                            act(t.id, () => platformApi.reactivateTenant(t.id, "Reactivated via Super Admin"))
                          }
                        >
                          Reactivate
                        </Button>
                      )}
                      {(t.status === "suspended" || t.status === "failed") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === t.id}
                          onClick={() => act(t.id, () => platformApi.archiveTenant(t.id, "Archived via Super Admin"))}
                        >
                          Archive
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}
