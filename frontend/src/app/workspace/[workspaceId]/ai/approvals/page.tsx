import React from "react";
import { LiveAgent } from "@/features/commerce/LiveAgent";
import { isDemoModeEnabled } from "@/lib/api/client";
import { AiCommandView } from "@/features/ai/AiCommandView";

export default async function AiApprovalsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveAgent workspaceId={workspaceId} tab="requests" />;
  return <AiCommandView workspaceId={workspaceId} activeTab="approvals" />;
}

