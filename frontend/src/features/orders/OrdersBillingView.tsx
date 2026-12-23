"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FileText, Plus, Truck } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { DEMO_ORDERS, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { cn, formatInr } from "@/lib/utilities/cn";

type OrderTab = "orders" | "ai-captured" | "quotations" | "billing" | "dispatch";

export function OrdersBillingView({
  workspaceId,
  activeTab,
}: {
  workspaceId: string;
  activeTab: OrderTab;
}) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const [draftOpen, setDraftOpen] = useState(false);

  const orders = isDemoModeEnabled()
    ? activeTab === "ai-captured"
      ? DEMO_ORDERS.filter((o) => o.channel.includes("AI") || o.channel.includes("Voice"))
      : DEMO_ORDERS
    : [];

  const tabs: { id: OrderTab; label: string; href: string }[] = [
    { id: "orders", label: "All Orders", href: `/workspace/${workspaceId}/orders` },
    { id: "ai-captured", label: "AI-Captured Orders", href: `/workspace/${workspaceId}/orders/ai-captured` },
    { id: "quotations", label: "Quotations", href: `/workspace/${workspaceId}/quotations` },
    { id: "billing", label: "GST Billing & Invoices", href: `/workspace/${workspaceId}/billing` },
    { id: "dispatch", label: "Dispatch & Beats", href: `/workspace/${workspaceId}/dispatch` },
  ];

  const columns: ColumnDef<(typeof DEMO_ORDERS)[number]>[] = [
    { key: "id", header: "Reference ID", sortable: true },
    { key: "customer", header: "Customer / Dealer", sortable: true },
    { key: "channel", header: "Source Channel" },
    { key: "items", header: "Lines", align: "right" },
    { key: "amountInr", header: "Total (INR)", align: "right", render: (r) => formatInr(r.amountInr) },
    { key: "date", header: "Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge tone={r.status.includes("HITL") ? "warning" : r.status === "Invoiced" ? "success" : "accent"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={ws?.industry} workspaceName={ws?.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Orders, Billing & Dispatch</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Draft orders, AI voice-captured review, GST invoice previews, and beat dispatch.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline">
              <FileText className="h-4 w-4" /> Invoice Preview
            </Button>
            <Button size="sm" variant="accent" onClick={() => setDraftOpen(true)}>
              <Plus className="h-4 w-4" /> Create Draft Order
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3 dark:border-dark-outline-variant">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium",
                activeTab === t.id
                  ? "bg-primary-brand text-white dark:bg-dark-accent dark:text-dark-on-accent"
                  : "bg-light-surface-container-low text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant"
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>

        <DataTable data={orders} columns={columns} />

        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 text-xs text-light-on-surface-variant dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
          <Truck className="mr-1.5 inline h-4 w-4 text-accent-brand" />
          Invoice finalization and dispatch confirmation require backend validation (/api/v1/orders, /api/v1/billing) in Phase 03.
        </div>

        <Dialog
          open={draftOpen}
          onClose={() => setDraftOpen(false)}
          title="New Draft Order"
          description="Draft orders are validated against stock & credit limits on the backend."
        >
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Customer / Dealer</label>
              <Input placeholder="Venkateswara Rythu Depot" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">SKU / Quantity</label>
              <Input placeholder="AGRO-IMID-178 x 20 Bottles" />
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setDraftOpen(false)}>Cancel</Button>
              <Button onClick={() => setDraftOpen(false)}>Save Draft (Preview)</Button>
            </div>
          </div>
        </Dialog>
      </div>
    </WorkspaceLayout>
  );
}

