"use client";

import React, { useEffect, useState } from "react";
import { ErrorState } from "@/components/feedback/FeedbackStates";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi, type PlatformAuditLogItem } from "@/lib/api/platform";

export default function PlatformAuditPage() {
  const [failed, setFailed] = useState(false);
  const [logs, setLogs] = useState<PlatformAuditLogItem[]>([]);

  useEffect(() => {
    void platformApi
      .getAudit(100)
      .then((r) => setLogs(r.data.logs))
      .catch(() => setFailed(true));
  }, []);

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Activity log</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Who did what on the platform, newest first.
          </p>
        </div>
        {failed && <ErrorState />}
        <Card>
          <CardHeader>
            <CardTitle>Latest ({logs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant"
              >
                <div>
                  <Badge tone="primary">{l.action.replaceAll("_", " ")}</Badge>
                  <span className="ml-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {l.actor_email || "VKR36"}
                  </span>
                </div>
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {new Date(l.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}
