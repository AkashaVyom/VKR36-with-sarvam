"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api/client";
import { employeesApi, type TenantProfileData } from "@/lib/api/employees";

export default function SettingsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const [profile, setProfile] = useState<TenantProfileData | null>(null);
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [pRes, fRes] = await Promise.all([
        employeesApi.getTenantProfile(workspaceId),
        employeesApi.getTenantFeatures(workspaceId),
      ]);
      setProfile(pRes.data);
      setDisplayName(pRes.data.display_name);
      setFeatures(fRes.data.features);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The settings could not be loaded.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      await employeesApi.updateTenantSettings(workspaceId, { display_name: displayName });
      setMsg("Saved.");
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The settings could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceLayout workspaceId={workspaceId}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Settings</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The name of your business and the parts that are switched on.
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
        {msg && (
          <div
            role="status"
            className="rounded-md bg-light-success-container p-3 text-sm text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container"
          >
            {msg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Business</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label htmlFor="f-short-name-to-show" className="mb-1.5 block text-[13px] font-medium">
                    Short name to show
                  </label>
                  <Input
                    id="f-short-name-to-show"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Code:</span>{" "}
                    <code className="font-mono">{profile?.tenant_code || workspaceId}</code>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Trade:</span>{" "}
                    <Badge tone="primary">{profile?.industry_code || "—"}</Badge>
                  </div>
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Parts of VKR36</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {Object.entries(features).map(([key, enabled]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded border border-light-outline-variant px-2.5 py-1.5 text-xs dark:border-dark-outline-variant"
                >
                  <span className="font-mono">{key}</span>
                  <Badge tone={enabled ? "success" : "warning"}>{enabled ? "On" : "Off"}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
