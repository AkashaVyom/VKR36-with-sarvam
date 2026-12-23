"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ApiClientError } from "@/lib/api/client";
import { platformApi, type PlatformProvisioningJob } from "@/lib/api/platform";

export default function PlatformProvisioningPage() {
  const [jobs, setJobs] = useState<PlatformProvisioningJob[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await platformApi.listProvisioningJobs();
      setJobs(res.data.jobs);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to load provisioning jobs.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (jobId: string) => {
    setBusyId(jobId);
    setErrorMsg(null);
    try {
      await platformApi.retryProvisioningJob(jobId);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Retry failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Provisioning Jobs</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Durable database-per-tenant provisioning state machine and retry console.
          </p>
        </div>
        {errorMsg && <div className="rounded border border-danger/40 bg-danger/10 p-3 text-xs text-danger">{errorMsg}</div>}
        <Card>
          <CardHeader><CardTitle>Job Queue ({jobs.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="py-2 pr-3">Tenant</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 pr-3">Stage</th>
                  <th className="py-2 pr-3">Progress</th>
                  <th className="py-2 pr-3">Attempts</th>
                  <th className="py-2 pr-3">Error</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                    <td className="py-2.5 pr-3 font-medium">{j.business_name} <span className="font-mono text-light-on-surface-variant">({j.tenant_code})</span></td>
                    <td className="py-2.5 pr-3"><Badge tone={j.state === "completed" || j.state === "active" ? "success" : j.state === "failed" ? "error" : "warning"}>{j.state}</Badge></td>
                    <td className="py-2.5 pr-3">{j.current_stage}</td>
                    <td className="py-2.5 pr-3">{j.progress_pct}%</td>
                    <td className="py-2.5 pr-3">{j.attempts}</td>
                    <td className="py-2.5 pr-3 text-danger">{j.last_error_message || "—"}</td>
                    <td className="py-2.5">
                      {j.state === "failed" && (
                        <Button size="sm" variant="outline" disabled={busyId === j.id} onClick={() => retry(j.id)}>
                          Retry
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

