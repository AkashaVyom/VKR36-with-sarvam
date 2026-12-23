import React from "react";
import { WorkspaceSupportingView } from "@/components/shared/WorkspaceSupportingView";

export default async function NotificationsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return (
    <WorkspaceSupportingView
      workspaceId={workspaceId}
      title="Notifications & Alerts"
      description="Low stock, near-expiry batch, overdue credit, and HITL approval notifications."
      plannedEndpoint="/api/v1/notifications"
    />
  );
}

