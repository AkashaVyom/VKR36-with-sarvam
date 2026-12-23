import React from "react";
import { LiveDocuments } from "@/features/commerce/LiveDocuments";
import { isDemoModeEnabled } from "@/lib/api/client";
import { OrdersBillingView } from "@/features/orders/OrdersBillingView";

export default async function OrdersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveDocuments workspaceId={workspaceId} kind="sales" />;
  return <OrdersBillingView workspaceId={workspaceId} activeTab="orders" />;
}

