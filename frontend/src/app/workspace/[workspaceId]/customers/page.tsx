import React from "react";
import { LiveParties } from "@/features/commerce/LiveParties";
import { isDemoModeEnabled } from "@/lib/api/client";
import { WorkspaceSupportingView } from "@/components/shared/WorkspaceSupportingView";

export default async function CustomersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveParties workspaceId={workspaceId} kind="customers" />;
  return (
    <WorkspaceSupportingView
      workspaceId={workspaceId}
      title="Customers"
      description="The people and shops who buy from you."
    />
  );
}
