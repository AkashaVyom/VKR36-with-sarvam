import React from "react";
import { OrdersBillingView } from "@/features/orders/OrdersBillingView";

export default async function DispatchPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <OrdersBillingView workspaceId={workspaceId} activeTab="dispatch" />;
}

