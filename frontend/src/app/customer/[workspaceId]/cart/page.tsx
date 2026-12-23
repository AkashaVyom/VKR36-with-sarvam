import React from "react";
import { CustomerPortalView } from "@/features/customer-portal/CustomerPortalView";

export default async function CustomerCartPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <CustomerPortalView workspaceId={workspaceId} activeTab="cart" />;
}

