import React from "react";
import { LiveParties } from "@/features/commerce/LiveParties";
import { isDemoModeEnabled } from "@/lib/api/client";
import { WorkspaceSupportingView } from "@/components/shared/WorkspaceSupportingView";

export default async function SuppliersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveParties workspaceId={workspaceId} kind="suppliers" />;
  return (
    <WorkspaceSupportingView
      workspaceId={workspaceId}
      title="Suppliers & Manufacturers"
      description="Manufacturer and principal vendor directory, GST details, and payable terms."
      plannedEndpoint="/api/v1/suppliers"
    />
  );
}

