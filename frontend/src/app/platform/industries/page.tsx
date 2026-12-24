"use client";

import React, { useEffect, useState } from "react";
import { ErrorState } from "@/components/feedback/FeedbackStates";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi } from "@/lib/api/platform";

export default function PlatformIndustriesPage() {
  const [failed, setFailed] = useState(false);
  const [industries, setIndustries] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    void platformApi
      .listIndustries()
      .then((r) => setIndustries(r.data.industries))
      .catch(() => setFailed(true));
  }, []);

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Industries</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The trades a business can choose.
          </p>
        </div>
        {failed && <ErrorState />}
        <div className="grid gap-4 md:grid-cols-3">
          {industries.map((ind) => (
            <Card key={String(ind.code)}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{String(ind.display_name)}</CardTitle>
                  <Badge tone="primary">{String(ind.code)}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {String(ind.description || "")}
                </p>
                <p>
                  <strong>Version:</strong> {String(ind.config_version)}
                </p>
                <p>
                  <strong>Units:</strong> {(ind.default_units as string[] | undefined)?.join(", ")}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </PlatformLayout>
  );
}
