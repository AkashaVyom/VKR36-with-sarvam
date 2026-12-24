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

export function CallingCentreView({ workspaceId, activeTab }: { workspaceId: string; activeTab: CallingTab }) {
  return (
    <AiWorkspaceLayout workspaceId={workspaceId} mode="calling">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Calls</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              A sample of phone calls with the AI agent. No real calls are made.
            </p>
          </div>
          <Badge tone="warning">Sample, no real calls</Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="Voice minutes used"
            value="0 / 100 mins"
            delta="Sample"
            icon={<Clock className="h-5 w-5" />}
          />
          <KpiCard
            label="Money spent"
            value="₹0 / 300"
            delta="No automatic recharge"
            tone="success"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard
            label="Phone number"
            value="Not connected"
            delta="Needs a calling company"
            icon={<PhoneCall className="h-5 w-5" />}
          />
        </div>

        {(activeTab === "overview" || activeTab === "live") && (
          <div className="space-y-4">
            <AudioWaveformPlaceholder label="A Telugu order call (sample)" />
            <Card>
              <CardHeader>
                <CardTitle>Sample conversation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <strong>Dealer:</strong> “నమస్కారం, వెంకటేశ్వర రైతు డిపో నుండి మాట్లాడుతున్నాను. ఇమిడా 1 లీటర్ 20 బాటిల్స్ పంపండి.”
                </p>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <strong>Agent:</strong> “ధన్యవాదాలు. Imidacloprid 17.8% SL (20 Bottles) డ్రాఫ్ట్ ఆర్డర్ సిద్ధం చేయబడింది. ఓనర్ ఆమోదం
                  తర్వాత డిస్పాచ్ అవుతుంది.”
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "agents" && (
          <Card>
            <CardHeader>
              <CardTitle>Voice agent (sample)</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="f-agent-short-name-to-show" className="mb-1.5 block text-[13px] font-medium">
                  Agent Short name to show
                </label>
                <Input id="f-agent-short-name-to-show" defaultValue="VKR36 Telugu Order Desk" />
              </div>
              <div>
                <label htmlFor="f-primary-language" className="mb-1.5 block text-[13px] font-medium">
                  Primary Language
                </label>
                <Input id="f-primary-language" defaultValue="Telugu (te-IN) + English" />
              </div>
              <div className="sm:col-span-2">
                <Button disabled>Save</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "history" && (
          <Card>
            <CardHeader>
              <CardTitle>Call history</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Past calls will be listed here.
            </CardContent>
          </Card>
        )}

        {activeTab === "scheduled" && (
          <ApprovalCard
            title="Payment reminder calls to 12 dealers"
            requester="Collections Scheduler"
            impact="No call is made until you approve"
            details="Target: Overdue > 30 days accounts in Guntur beat. Language: Telugu."
          />
        )}

        {activeTab === "usage" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-success" /> Budget
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p>
                Budget <strong>₹300</strong>, spent <strong>₹0</strong>.
              </p>
              <p>Calls stop when the budget is used up.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </AiWorkspaceLayout>
  );
}
