import React from "react";
import { LiveAgent } from "@/features/commerce/LiveAgent";
import { isDemoModeEnabled } from "@/lib/api/client";
import { OrdersBillingView } from "@/features/orders/OrdersBillingView";

export default async function AiCapturedOrdersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveAgent workspaceId={workspaceId} tab="requests" />;
  return <OrdersBillingView workspaceId={workspaceId} activeTab="ai-captured" />;
}

