import React from "react";
import { LiveAgent } from "@/features/commerce/LiveAgent";
import { isDemoModeEnabled } from "@/lib/api/client";
import { AiCommandView } from "@/features/ai/AiCommandView";

export default async function AiKnowledgePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveAgent workspaceId={workspaceId} tab="shop" />;
  return <AiCommandView workspaceId={workspaceId} activeTab="knowledge" />;
}

