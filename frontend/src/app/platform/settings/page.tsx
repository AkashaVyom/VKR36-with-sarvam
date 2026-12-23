"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { platformApi, type FeatureFlagItem } from "@/lib/api/platform";

export default function PlatformSettingsPage() {
  const [flags, setFlags] = useState<FeatureFlagItem[]>([]);

  const load = useCallback(async () => {
    const res = await platformApi.listFeatureFlags();
    setFlags(res.data.feature_flags);
  }, []);

  useEffect(() => {
    void load().catch(() => {});
  }, [load]);

  const toggle = async (f: FeatureFlagItem) => {
    await platformApi.updateGlobalFlag(f.key, !f.default_enabled);
    await load();
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Feature Flags</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Global default module rollout flags across VKR36 workspaces.
          </p>
        </div>
        <Card>
          <CardHeader><CardTitle>Feature Controls ({flags.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {flags.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded border border-light-outline-variant px-3 py-2.5 text-xs dark:border-dark-outline-variant">
                <div>
                  <p className="font-semibold">{f.name} <span className="font-mono text-light-on-surface-variant">({f.key})</span></p>
                  <p className="text-light-on-surface-variant">{f.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={f.default_enabled ? "success" : "warning"}>{f.default_enabled ? "Enabled" : "Disabled"}</Badge>
                  <Button size="sm" variant="outline" onClick={() => toggle(f)}>Toggle</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}

