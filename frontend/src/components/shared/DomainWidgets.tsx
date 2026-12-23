"use client";

import React, { useState } from "react";
import { CheckCircle2, ShieldAlert, XCircle, Send, UploadCloud, Mic } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ConfirmDialog } from "@/components/ui/Dialog";

export function ApprovalCard({
  title,
  requester,
  impact,
  details,
  onApprove,
  onReject,
}: {
  title: string;
  requester: string;
  impact: string;
  details: string;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [decision, setDecision] = useState<"pending" | "approved" | "rejected">("pending");

  return (
    <Card className="border-l-4 border-l-warning">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-warning" />
            <h4 className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">{title}</h4>
          </div>
          <Badge tone={decision === "approved" ? "success" : decision === "rejected" ? "error" : "warning"}>
            {decision === "pending" ? "HITL Approval Required" : decision.toUpperCase()}
          </Badge>
        </div>
        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Requested by <span className="font-medium">{requester}</span> • Impact: <span className="font-medium">{impact}</span>
        </p>
        <p className="text-sm text-light-on-surface dark:text-dark-on-surface">{details}</p>
        {decision === "pending" && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="success" onClick={() => setConfirmOpen(true)}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve (Preview)
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDecision("rejected");
                onReject?.();
              }}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setDecision("approved");
          onApprove?.();
        }}
        title="Confirm Human Approval"
        description="In Phase 01 UI preview mode, this records a local UI state only. Authoritative HITL approval is enforced by the FastAPI backend in Phase 04."
        confirmLabel="Confirm Preview Approval"
      />
    </Card>
  );
}

export function WorkflowDiagram({
  steps,
}: {
  steps: { id: string; label: string; status: "done" | "active" | "pending" }[];
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {steps.map((step, idx) => (
        <React.Fragment key={step.id}>
          <div className="flex items-center gap-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-xs font-medium dark:border-dark-outline-variant dark:bg-dark-surface-container">
            <span
              className={
                step.status === "done"
                  ? "h-2.5 w-2.5 rounded-full bg-success"
                  : step.status === "active"
                  ? "h-2.5 w-2.5 rounded-full bg-accent-brand"
                  : "h-2.5 w-2.5 rounded-full bg-light-outline"
              }
            />
            <span>{step.label}</span>
          </div>
          {idx < steps.length - 1 && (
            <span className="hidden text-light-outline sm:inline" aria-hidden="true">
              →
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export function ChatInterface({
  title = "VKR36 AI Copilot",
  placeholder = "Ask about stock, dealer credit, or draft orders...",
  initialMessages,
}: {
  title?: string;
  placeholder?: string;
  initialMessages: { id: string; sender: "user" | "assistant"; text: string }[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), sender: "user", text: draft.trim() },
      {
        id: String(Date.now() + 1),
        sender: "assistant",
        text: "UI Preview Mode: LangGraph + FastMCP backend is not connected in Phase 01. Requests will route through /api/v1/ai/chat in Phase 04.",
      },
    ]);
    setDraft("");
  };

  return (
    <Card className="flex h-[420px] flex-col">
      <CardHeader className="py-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3 overflow-hidden p-4">
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={
                m.sender === "user"
                  ? "ml-auto max-w-[80%] rounded-lg bg-primary-brand px-3.5 py-2 text-sm text-white"
                  : "mr-auto max-w-[85%] rounded-lg bg-light-surface-container-low px-3.5 py-2 text-sm text-light-on-surface dark:bg-dark-surface-container dark:text-dark-on-surface"
              }
            >
              {m.text}
            </div>
          ))}
        </div>
        <form onSubmit={handleSend} className="flex gap-2">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} />
          <Button type="submit" size="icon" aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AudioWaveformPlaceholder({ label = "Sarvam Voice Stream (Preview Placeholder)" }: { label?: string }) {
  const bars = [18, 32, 24, 42, 28, 36, 16, 40, 26, 30, 20, 34];
  return (
    <div className="flex items-center gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-3 dark:border-dark-outline-variant dark:bg-dark-surface-container">
      <Mic className="h-4 w-4 text-accent-brand" />
      <div className="flex h-8 items-center gap-1" aria-hidden="true">
        {bars.map((h, i) => (
          <span
            key={i}
            style={{ height: `${h}px` }}
            className="w-1 rounded-full bg-accent-brand/70 dark:bg-dark-accent/70"
          />
        ))}
      </div>
      <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {label}
      </span>
    </div>
  );
}

export function FileUploadDropzone({ label = "Upload PDF, CSV, or Product Brochure (ChromaDB RAG — Phase 04)" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-light-outline-variant p-6 text-center dark:border-dark-outline-variant">
      <UploadCloud className="h-8 w-8 text-accent-brand" />
      <p className="mt-2 text-sm font-medium text-light-on-surface dark:text-dark-on-surface">{label}</p>
      <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Backend ingestion endpoint (/api/v1/knowledge/upload) pending Phase 04.
      </p>
    </div>
  );
}

