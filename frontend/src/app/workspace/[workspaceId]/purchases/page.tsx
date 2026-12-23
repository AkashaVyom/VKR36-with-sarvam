import React from "react";
import { LiveDocuments } from "@/features/commerce/LiveDocuments";
import { isDemoModeEnabled } from "@/lib/api/client";
import { WorkspaceSupportingView } from "@/components/shared/WorkspaceSupportingView";

export default async function PurchasesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveDocuments workspaceId={workspaceId} kind="purchases" />;
  return (
    <WorkspaceSupportingView
      workspaceId={workspaceId}
      title="Purchase Orders & GRN"
      description="Inward purchase orders, batch/expiry intake, and supplier invoice reconciliation."
      plannedEndpoint="/api/v1/purchases"
    />
  );
}

