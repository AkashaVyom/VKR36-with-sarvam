"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Truck } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { NotReady } from "@/components/shared/WorkspaceSupportingView";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { DEMO_ORDERS, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { cn, formatInr } from "@/lib/utilities/cn";

type OrderTab = "orders" | "ai-captured" | "quotations" | "billing" | "dispatch";

export function OrdersBillingView({ workspaceId, activeTab }: { workspaceId: string; activeTab: OrderTab }) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const [draftOpen, setDraftOpen] = useState(false);

  if (!isDemoModeEnabled()) {
    const quotes = activeTab === "quotations";
    return (
      <WorkspaceLayout workspaceId={workspaceId}>
        <NotReady
          title={quotes ? "Quotations are not ready yet" : "Dispatch is not ready yet"}
          description={
            quotes
              ? "You can already make a bill, take part of the money, and collect the rest later."
              : "Each sale already reduces your stock. Planning delivery routes comes later."
          }
          links={[
            { href: `/workspace/${workspaceId}/orders`, label: "Open sales" },
            { href: `/workspace/${workspaceId}/ledger`, label: "Billing & dues" },
          ]}
        />
      </WorkspaceLayout>
    );
  }

  const orders =
    activeTab === "ai-captured"
      ? DEMO_ORDERS.filter((o) => o.channel.includes("AI") || o.channel.includes("Voice"))
      : DEMO_ORDERS;

  const tabs: { id: OrderTab; label: string; href: string }[] = [
    { id: "orders", label: "All orders", href: `/workspace/${workspaceId}/orders` },
    { id: "ai-captured", label: "From the AI agent", href: `/workspace/${workspaceId}/orders/ai-captured` },
    { id: "quotations", label: "Quotations", href: `/workspace/${workspaceId}/quotations` },
    { id: "billing", label: "Billing", href: `/workspace/${workspaceId}/billing` },
    { id: "dispatch", label: "Dispatch", href: `/workspace/${workspaceId}/dispatch` },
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
        <Badge tone={r.status.includes("approval") ? "warning" : r.status === "Invoiced" ? "success" : "accent"}>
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
            <h1 className="text-2xl font-semibold sm:text-3xl">Orders and billing</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              A sample of orders from every channel.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="accent" onClick={() => setDraftOpen(true)}>
              <Plus className="h-4 w-4" /> Create Draft Order
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link key={t.id} href={t.href} className={cn("pill", activeTab === t.id && "pill-on")}>
              {t.label}
            </Link>
          ))}
        </div>

        <DataTable data={orders} columns={columns} />

        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 text-xs text-light-on-surface-variant dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
          <Truck className="mr-1.5 inline h-4 w-4 text-accent-brand" />
          This is sample data, so nothing here is saved.
        </div>

        <Dialog
          open={draftOpen}
          onClose={() => setDraftOpen(false)}
          title="New Draft Order"
          description="This is a sample form. Nothing is saved."
        >
          <div className="space-y-3 text-sm">
            <div>
              <label htmlFor="f-customer-dealer" className="mb-1.5 block text-[13px] font-medium">
                Customer / Dealer
              </label>
              <Input id="f-customer-dealer" placeholder="Venkateswara Rythu Depot" />
            </div>
            <div>
              <label htmlFor="f-sku-quantity" className="mb-1.5 block text-[13px] font-medium">
                SKU / Quantity
              </label>
              <Input id="f-sku-quantity" placeholder="AGRO-IMID-178 x 20 Bottles" />
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setDraftOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setDraftOpen(false)}>Save</Button>
            </div>
          </div>
        </Dialog>
      </div>
    </WorkspaceLayout>
  );
}
