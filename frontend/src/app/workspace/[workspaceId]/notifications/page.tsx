import React from "react";
import { WorkspaceSupportingView } from "@/components/shared/WorkspaceSupportingView";

export default async function NotificationsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return (
    <WorkspaceSupportingView
      workspaceId={workspaceId}
      title="Notifications are not ready yet"
      description="Low stock and stock that expires soon are already listed on their own page."
      links={[{ href: `/workspace/${workspaceId}/inventory`, label: "Open stock alerts" }]}
    />
  );
}
