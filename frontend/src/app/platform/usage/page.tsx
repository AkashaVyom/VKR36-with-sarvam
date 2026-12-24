"use client";

import React, { useEffect, useState } from "react";
import { ErrorState } from "@/components/feedback/FeedbackStates";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi } from "@/lib/api/platform";

export default function PlatformUsagePage() {
  const [failed, setFailed] = useState(false);
  const [databases, setDatabases] = useState<{ db_name: string; size_bytes: number }[]>([]);

  useEffect(() => {
    void platformApi
      .getUsage()
      .then((r) => setDatabases(r.data.databases))
      .catch(() => setFailed(true));
  }, []);

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Storage</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The space each database uses.
          </p>
        </div>
        {failed && <ErrorState />}
        <Card>
          <CardHeader>
            <CardTitle>Database sizes</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Database</th>
                  <th className="whitespace-nowrap py-2 text-[13px] font-medium">Size (MB)</th>
                </tr>
              </thead>
              <tbody>
                {databases.map((db) => (
                  <tr
                    key={db.db_name}
                    className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                  >
                    <td className="py-2 pr-3 font-mono">{db.db_name}</td>
                    <td className="py-2">{(db.size_bytes / (1024 * 1024)).toFixed(2)} MB</td>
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
