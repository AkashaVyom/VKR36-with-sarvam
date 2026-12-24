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
      setErrorMsg(err instanceof ApiClientError ? err.message : "The setup jobs could not be loaded.");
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
          <h1 className="text-2xl font-semibold sm:text-3xl">Setup jobs</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Each new business gets its own database. Retry a setup here if it failed.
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
            <CardTitle>Jobs ({jobs.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Business</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">State</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Stage</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Progress</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Attempts</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Error</th>
                  <th className="whitespace-nowrap py-2 text-[13px] font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr
                    key={j.id}
                    className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                  >
                    <td className="py-2.5 pr-4 font-medium">
                      {j.business_name}{" "}
                      <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        ({j.tenant_code})
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        tone={
                          j.state === "completed" || j.state === "active"
                            ? "success"
                            : j.state === "failed"
                              ? "error"
                              : "warning"
                        }
                      >
                        {j.state}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4">{j.current_stage}</td>
                    <td className="py-2.5 pr-4">{j.progress_pct}%</td>
                    <td className="py-2.5 pr-4">{j.attempts}</td>
                    <td className="py-2.5 pr-4 text-danger">{j.last_error_message || "—"}</td>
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
