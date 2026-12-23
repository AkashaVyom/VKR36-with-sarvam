import React from "react";
import { CreditLedgerView } from "@/features/ledger/CreditLedgerView";

export default async function CreditApprovalsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <CreditLedgerView workspaceId={workspaceId} activeTab="credit-approvals" />;
}

