"use client";

import React, { useEffect, useState } from "react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi, type PlatformAuditLogItem } from "@/lib/api/platform";

export default function PlatformAuditPage() {
  const [logs, setLogs] = useState<PlatformAuditLogItem[]>([]);

  useEffect(() => {
    void platformApi.getAudit(100).then((r) => setLogs(r.data.logs)).catch(() => {});
  }, []);

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Audit Logs</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Immutable administrative, provisioning, lifecycle, and membership audit trail.
          </p>
        </div>
        <Card>
          <CardHeader><CardTitle>Recent Events ({logs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant">
                <div>
                  <Badge tone="primary">{l.action}</Badge>
                  <span className="ml-2 text-light-on-surface-variant">{l.actor_email || "system"}</span>
                </div>
                <span className="font-mono text-[11px] text-light-on-surface-variant">{l.created_at}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}

