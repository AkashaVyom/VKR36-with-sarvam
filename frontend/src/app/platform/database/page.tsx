"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ApiClientError } from "@/lib/api/client";
import { platformApi } from "@/lib/api/platform";

export default function PlatformDatabasePage() {
  const [dbs, setDbs] = useState<Record<string, unknown>[]>([]);
  const [runs, setRuns] = useState<Record<string, unknown>[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await platformApi.listMigrations();
      setDbs(res.data.databases);
      setRuns(res.data.runs);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to load migration status.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upgrade = async (tenantId: string) => {
    setBusyId(tenantId);
    setErrorMsg(null);
    try {
      await platformApi.upgradeMigration(tenantId, "head");
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Migration upgrade failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Database updates</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The version of each business’s database, and the button to update it.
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
            <CardTitle>Databases ({dbs.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Business</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Database</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Version</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Active</th>
                  <th className="whitespace-nowrap py-2 text-[13px] font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {dbs.map((d) => (
                  <tr
                    key={String(d.tenant_id)}
                    className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                  >
                    <td className="py-2.5 pr-4 font-medium">{String(d.business_name)}</td>
                    <td className="py-2.5 pr-4 font-mono">{String(d.db_name)}</td>
                    <td className="py-2.5 pr-4 font-mono">{String(d.schema_version || "Not recorded")}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={d.is_active ? "success" : "warning"}>{d.is_active ? "Active" : "Inactive"}</Badge>
                    </td>
                    <td className="py-2.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === String(d.tenant_id)}
                        onClick={() => upgrade(String(d.tenant_id))}
                      >
                        Upgrade to Head
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent Migration Runs ({runs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {runs.length === 0 ? (
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No recorded migration runs yet.
              </p>
            ) : (
              runs.map((r) => (
                <div
                  key={String(r.id)}
                  className="flex items-center justify-between rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant"
                >
                  <span>
                    <strong>{String(r.tenant_code)}</strong>: {String(r.from_revision || "none")} →{" "}
                    {String(r.to_revision)}
                  </span>
                  <Badge tone={r.status === "completed" ? "success" : "error"}>{String(r.status)}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}
