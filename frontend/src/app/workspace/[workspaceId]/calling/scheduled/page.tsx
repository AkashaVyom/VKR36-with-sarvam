import React from "react";
import { LiveAgent } from "@/features/commerce/LiveAgent";
import { isDemoModeEnabled } from "@/lib/api/client";
import { CallingCentreView } from "@/features/calling/CallingCentreView";

export default async function CallingScheduledPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveAgent workspaceId={workspaceId} tab="talk" />;
  return <CallingCentreView workspaceId={workspaceId} activeTab="scheduled" />;
}

