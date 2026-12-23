"use client";

import React from "react";
import { PhoneCall, IndianRupee, Clock, ShieldAlert } from "lucide-react";
import { AiWorkspaceLayout } from "@/components/layouts/AiWorkspaceLayout";
import { KpiCard } from "@/components/shared/KpiCard";
import { AudioWaveformPlaceholder, ApprovalCard } from "@/components/shared/DomainWidgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

type CallingTab = "overview" | "live" | "agents" | "history" | "scheduled" | "usage";

export function CallingCentreView({
  workspaceId,
  activeTab,
}: {
  workspaceId: string;
  activeTab: CallingTab;
}) {
  return (
    <AiWorkspaceLayout workspaceId={workspaceId} mode="calling">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Sarvam Calling Centre</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inbound & outbound voice workflows via Sarvam Voice Agents APIs. No live calls are initiated in Phase 01.
            </p>
          </div>
          <Badge tone="warning">Preview Only — No Live Calls</Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard label="Voice Minutes Used" value="0 / 100 mins" delta="Phase 01 Preview" icon={<Clock className="h-5 w-5" />} />
          <KpiCard label="Cash Expenditure" value="INR 0 / 300" delta="Auto-recharge disabled" tone="success" icon={<IndianRupee className="h-5 w-5" />} />
          <KpiCard label="Sarvam API Status" value="Pending Phase 04" delta="Backend integration" icon={<PhoneCall className="h-5 w-5" />} />
        </div>

        {(activeTab === "overview" || activeTab === "live") && (
          <div className="space-y-4">
            <AudioWaveformPlaceholder label="Inbound Telugu Order Stream Monitor (UI Preview)" />
            <Card>
              <CardHeader>
                <CardTitle>Sample Transcript View (Preview Fixture)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><strong>Dealer (TE):</strong> “నమస్కారం, వెంకటేశ్వర రైతు డిపో నుండి మాట్లాడుతున్నాను. ఇమిడా 1 లీటర్ 20 బాటిల్స్ పంపండి.”</p>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <strong>Sarvam Agent:</strong> “ధన్యవాదాలు. Imidacloprid 17.8% SL (20 Bottles) డ్రాఫ్ట్ ఆర్డర్ సిద్ధం చేయబడింది. ఓనర్ ఆమోదం తర్వాత డిస్పాచ్ అవుతుంది.”
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "agents" && (
          <Card>
            <CardHeader>
              <CardTitle>Configure Sarvam Voice Agent (Preview)</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Agent Display Name</label>
                <Input defaultValue="VKR36 Telugu Order Desk" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Primary Language</label>
                <Input defaultValue="Telugu (te-IN) + English" />
              </div>
              <div className="sm:col-span-2">
                <Button disabled>Save Agent Config (Pending Phase 04 /api/v1/calling/agents)</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "history" && (
          <Card>
            <CardHeader>
              <CardTitle>Call History & Transcripts</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Call logs, audio references, and extracted draft orders will load from <code className="font-mono text-xs">/api/v1/calling/history</code> in Phase 04.
            </CardContent>
          </Card>
        )}

        {activeTab === "scheduled" && (
          <ApprovalCard
            title="Scheduled Outbound Payment Reminder Batch (12 Dealers)"
            requester="Collections Scheduler"
            impact="Requires explicit human approval before outbound calling"
            details="Target: Overdue > 30 days accounts in Guntur beat. Language: Telugu."
          />
        )}

        {activeTab === "usage" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-success" /> Expenditure & Budget Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p>Initial cash budget: <strong>INR 300</strong> maximum. Actual spend in Phase 01: <strong>INR 0</strong>.</p>
              <p>Sarvam MCP is not required with Antigravity; calling integrates via FastAPI backend in Phase 04.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </AiWorkspaceLayout>
  );
}

