"use client";

import React from "react";
import { Bot, ShieldCheck, Wrench, Database } from "lucide-react";
import { AiWorkspaceLayout } from "@/components/layouts/AiWorkspaceLayout";
import { ApprovalCard, ChatInterface, FileUploadDropzone, WorkflowDiagram } from "@/components/shared/DomainWidgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

type AiTab = "copilot" | "agents" | "workflows" | "approvals" | "tools" | "knowledge" | "logs";

export function AiCommandView({ workspaceId, activeTab }: { workspaceId: string; activeTab: AiTab }) {
  const agents = [
    { name: "Order agent", stack: "Finds the product a customer means", status: "Sample" },
    { name: "Dues agent", stack: "Reads dues, never changes them", status: "Needs approval" },
    { name: "Expiry agent", stack: "Lists stock that expires soon", status: "Scheduled" },
  ];

  const mcpTools = [
    { name: "get_product_by_alias", scope: "Can only read", status: "Vetted" },
    { name: "check_dealer_credit", scope: "Can only read", status: "Vetted" },
    { name: "create_draft_order", scope: "Makes a draft that you approve", status: "Guarded" },
  ];

  return (
    <AiWorkspaceLayout workspaceId={workspaceId} mode="ai">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">AI agent</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              A sample of how the agent works.
            </p>
          </div>
          <Badge tone="success">
            <ShieldCheck className="h-3.5 w-3.5" /> Can’t change your data
          </Badge>
        </div>

        {activeTab === "copilot" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ChatInterface
                initialMessages={[
                  {
                    id: "m1",
                    sender: "assistant",
                    text: "Welcome to AI assistant (UI Preview). Ask about inventory batches, dealer credit ageing, or draft orders. Private reasoning is never exposed.",
                  },
                ]}
              />
            </div>
            <div className="space-y-4">
              <ApprovalCard
                title="Bulk Order Confirmation (#ORD-2026-1041)"
                requester="Order Matcher Agent"
                impact="₹42,800 • 60 Bottles"
                details="Captured via Telugu voice call. Requires human confirmation before invoicing."
              />
            </div>
          </div>
        )}

        {activeTab === "agents" && (
          <div className="grid gap-4 md:grid-cols-3">
            {agents.map((a) => (
              <Card key={a.name}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Bot className="h-4 w-4 text-accent-brand" /> {a.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{a.stack}</p>
                  <Badge tone="primary">{a.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeTab === "workflows" && (
          <Card>
            <CardHeader>
              <CardTitle>From order to bill</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <WorkflowDiagram
                steps={[
                  { id: "1", label: "Understand the order", status: "done" },
                  { id: "2", label: "Check stock and dues", status: "active" },
                  { id: "3", label: "You approve", status: "pending" },
                  { id: "4", label: "Save the order", status: "pending" },
                ]}
              />
            </CardContent>
          </Card>
        )}

        {activeTab === "approvals" && (
          <div className="grid gap-4 md:grid-cols-2">
            <ApprovalCard
              title="Credit Limit Override: Venkateswara Rythu Depot"
              requester="Credit Analyst Agent"
              impact="₹50,000 temporary limit increase"
              details="Sample request."
            />
            <ApprovalCard
              title="Bulk Order Confirmation: Kaveri Aqua Hatcheries"
              requester="Order Agent"
              impact="₹1,18,400 • 64 Bags"
              details="Requires owner sign-off prior to godown allocation."
            />
          </div>
        )}

        {activeTab === "tools" && (
          <div className="grid gap-4 md:grid-cols-3">
            {mcpTools.map((tool) => (
              <Card key={tool.name}>
                <CardContent className="space-y-2 p-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                    <Wrench className="h-4 w-4 text-accent-brand" /> {tool.name}
                  </div>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {tool.scope}
                  </p>
                  <Badge tone={tool.status === "Vetted" ? "success" : "warning"}>{tool.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeTab === "knowledge" && (
          <div className="space-y-4">
            <FileUploadDropzone />
            <Card>
              <CardContent className="flex items-center gap-3 p-4 text-sm">
                <Database className="h-5 w-5 text-accent-brand" />
                <span>The agent reads only your own shop’s information.</span>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "logs" && (
          <Card>
            <CardHeader>
              <CardTitle>Activity log</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Each thing the agent does will be listed here.
            </CardContent>
          </Card>
        )}
      </div>
    </AiWorkspaceLayout>
  );
}
