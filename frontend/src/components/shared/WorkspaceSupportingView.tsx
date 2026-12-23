import React from "react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DEMO_WORKSPACES } from "@/lib/demo/fixtures";

export function WorkspaceSupportingView({
  workspaceId,
  title,
  description,
  plannedEndpoint,
}: {
  workspaceId: string;
  title: string;
  description: string;
  plannedEndpoint: string;
}) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={ws?.industry} workspaceName={ws?.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {description}
            </p>
          </div>
          <Badge tone="warning">Pending Backend Integration</Badge>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{title} — Module Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <p>
              This supporting workspace module follows the VKR36 design system and is prepared for FastAPI integration at{" "}
              <code className="font-mono text-xs text-light-on-surface dark:text-dark-on-surface">{plannedEndpoint}</code>.
            </p>
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  );
}

