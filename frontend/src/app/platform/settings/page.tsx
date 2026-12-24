"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/feedback/FeedbackStates";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi, type FeatureFlagItem } from "@/lib/api/platform";

export default function PlatformSettingsPage() {
  const [failed, setFailed] = useState(false);
  const [flags, setFlags] = useState<FeatureFlagItem[]>([]);

  const load = useCallback(async () => {
    const res = await platformApi.listFeatureFlags();
    setFlags(res.data.feature_flags);
  }, []);

  useEffect(() => {
    void load().catch(() => setFailed(true));
  }, [load]);

  const toggle = async (f: FeatureFlagItem) => {
    await platformApi.updateGlobalFlag(f.key, !f.default_enabled);
    await load();
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Features</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Switch a part of VKR36 on or off for every business.
          </p>
        </div>
        {failed && <ErrorState />}
        <Card>
          <CardHeader>
            <CardTitle>All features ({flags.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {flags.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded border border-light-outline-variant px-3 py-2.5 text-sm dark:border-dark-outline-variant"
              >
                <div>
                  <p className="font-semibold">{f.name}</p>
                  <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{f.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={f.default_enabled ? "success" : "warning"}>{f.default_enabled ? "On" : "Off"}</Badge>
                  <Button size="sm" variant="outline" onClick={() => void toggle(f).catch(() => setFailed(true))}>
                    {f.default_enabled ? "Switch off" : "Switch on"}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}
