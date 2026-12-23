import React from "react";
import { CreditLedgerView } from "@/features/ledger/CreditLedgerView";

export default async function LedgerPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <CreditLedgerView workspaceId={workspaceId} activeTab="ledger" />;
}

