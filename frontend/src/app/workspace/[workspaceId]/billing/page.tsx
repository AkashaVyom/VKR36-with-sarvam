import React from "react";
import { OrdersBillingView } from "@/features/orders/OrdersBillingView";

export default async function BillingPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <OrdersBillingView workspaceId={workspaceId} activeTab="billing" />;
}

