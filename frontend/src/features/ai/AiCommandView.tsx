"use client";

import React from "react";
import { Bot, ShieldCheck, Wrench, Database } from "lucide-react";
import { AiWorkspaceLayout } from "@/components/layouts/AiWorkspaceLayout";
import {
  ApprovalCard,
  ChatInterface,
  FileUploadDropzone,
  WorkflowDiagram,
} from "@/components/shared/DomainWidgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

type AiTab = "copilot" | "agents" | "workflows" | "approvals" | "tools" | "knowledge" | "logs";

export function AiCommandView({
  workspaceId,
  activeTab,
}: {
  workspaceId: string;
  activeTab: AiTab;
}) {
  const agents = [
    { name: "Order & SKU Matcher Agent", stack: "LangGraph + RapidFuzz + ChromaDB", status: "Ready (Preview)" },
    { name: "Credit & Ledger Analyst Agent", stack: "LangChain + FastMCP Read Tools", status: "HITL Guarded" },
    { name: "Inventory Expiry Monitor", stack: "Deterministic FEFO Checker", status: "Scheduled" },
  ];

  const mcpTools = [
    { name: "get_product_by_alias", scope: "Tenant Read-Only", status: "Vetted" },
    { name: "check_dealer_credit", scope: "Tenant Read-Only", status: "Vetted" },
    { name: "create_draft_order", scope: "Tenant Draft Write (Requires HITL)", status: "Guarded" },
  ];

  return (
    <AiWorkspaceLayout workspaceId={workspaceId} mode="ai">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">AI Command Centre</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              LangGraph orchestration, vetted FastMCP tools, ChromaDB RAG, and HITL approvals. No raw SQL access.
            </p>
          </div>
          <Badge tone="success">
            <ShieldCheck className="h-3.5 w-3.5" /> No Unrestricted DB Access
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
                    text: "Welcome to VKR36 AI Copilot (UI Preview). Ask about inventory batches, dealer credit ageing, or draft orders. Private reasoning is never exposed.",
                  },
                ]}
              />
            </div>
            <div className="space-y-4">
              <ApprovalCard
                title="Bulk Order Confirmation (#ORD-2026-1041)"
                requester="Order Matcher Agent"
                impact="INR 42,800 • 60 Bottles"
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
              <CardTitle>LangGraph Order-to-Invoice Approval Graph</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <WorkflowDiagram
                steps={[
                  { id: "1", label: "Parse Input (EN/TE/HI)", status: "done" },
                  { id: "2", label: "FastMCP Stock & Credit Check", status: "active" },
                  { id: "3", label: "Human HITL Interrupt", status: "pending" },
                  { id: "4", label: "Commit Order", status: "pending" },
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
              impact="INR 50,000 temporary limit increase"
              details="Pending Phase 04 backend HITL queue (/api/v1/ai/approvals)."
            />
            <ApprovalCard
              title="Bulk Order Confirmation: Kaveri Aqua Hatcheries"
              requester="Order Agent"
              impact="INR 1,18,400 • 64 Bags"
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
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{tool.scope}</p>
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
                <span>Tenant-isolated ChromaDB collection + Sentence Transformers (`all-MiniLM-L6-v2`) planned for Phase 04.</span>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "logs" && (
          <Card>
            <CardHeader>
              <CardTitle>AI Execution & Tool Audit Log</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Structured tool-call audit records (excluding private model chain-of-thought) will stream from <code className="font-mono text-xs">/api/v1/ai/logs</code> in Phase 04.
            </CardContent>
          </Card>
        )}
      </div>
    </AiWorkspaceLayout>
  );
}

