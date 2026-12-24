import React from "react";
import { LiveBilling } from "@/features/commerce/LiveBilling";
import { isDemoModeEnabled } from "@/lib/api/client";
import { OrdersBillingView } from "@/features/orders/OrdersBillingView";

export default async function BillingPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveBilling workspaceId={workspaceId} tab="collection" />;
  return <OrdersBillingView workspaceId={workspaceId} activeTab="billing" />;
}

