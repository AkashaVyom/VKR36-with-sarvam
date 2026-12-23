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
          <h1 className="text-2xl font-bold">Database & Tenant Migrations</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Per-tenant Alembic revision tracking and explicit migration execution.
          </p>
        </div>
        {errorMsg && <div className="rounded border border-danger/40 bg-danger/10 p-3 text-xs text-danger">{errorMsg}</div>}
        <Card>
          <CardHeader><CardTitle>Tenant Databases ({dbs.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="py-2 pr-3">Tenant</th>
                  <th className="py-2 pr-3">DB Name</th>
                  <th className="py-2 pr-3">Schema Version</th>
                  <th className="py-2 pr-3">Active</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {dbs.map((d) => (
                  <tr key={String(d.tenant_id)} className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                    <td className="py-2.5 pr-3 font-medium">{String(d.business_name)}</td>
                    <td className="py-2.5 pr-3 font-mono">{String(d.db_name)}</td>
                    <td className="py-2.5 pr-3 font-mono">{String(d.schema_version || "untracked")}</td>
                    <td className="py-2.5 pr-3"><Badge tone={d.is_active ? "success" : "warning"}>{d.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="py-2.5">
                      <Button size="sm" variant="outline" disabled={busyId === String(d.tenant_id)} onClick={() => upgrade(String(d.tenant_id))}>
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
          <CardHeader><CardTitle>Recent Migration Runs ({runs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {runs.length === 0 ? <p className="text-light-on-surface-variant">No recorded migration runs yet.</p> : runs.map((r) => (
              <div key={String(r.id)} className="flex items-center justify-between rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant">
                <span><strong>{String(r.tenant_code)}</strong>: {String(r.from_revision || "none")} → {String(r.to_revision)}</span>
                <Badge tone={r.status === "completed" ? "success" : "error"}>{String(r.status)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}

