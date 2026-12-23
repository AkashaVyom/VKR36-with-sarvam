import React from "react";
import { CustomerPortalView } from "@/features/customer-portal/CustomerPortalView";

export default async function CustomerSupportPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <CustomerPortalView workspaceId={workspaceId} activeTab="support" />;
}

