import React from "react";
import { LiveBilling } from "@/features/commerce/LiveBilling";
import { isDemoModeEnabled } from "@/lib/api/client";
import { CreditLedgerView } from "@/features/ledger/CreditLedgerView";

export default async function PaymentsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveBilling workspaceId={workspaceId} tab="payments" />;
  return <CreditLedgerView workspaceId={workspaceId} activeTab="payments" />;
}

