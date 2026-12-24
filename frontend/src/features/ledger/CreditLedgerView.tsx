"use client";

import React, { useState } from "react";
import Link from "next/link";
import { IndianRupee, Plus } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { ApprovalCard } from "@/components/shared/DomainWidgets";
import { KpiCard } from "@/components/shared/KpiCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { DEMO_LEDGER_ACCOUNTS, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { cn, formatInr } from "@/lib/utilities/cn";

type LedgerTab = "ledger" | "payments" | "credit-approvals";

export function CreditLedgerView({ workspaceId, activeTab }: { workspaceId: string; activeTab: LedgerTab }) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const [paymentOpen, setPaymentOpen] = useState(false);
  const demo = isDemoModeEnabled();
  const accounts = demo ? DEMO_LEDGER_ACCOUNTS : [];

  const tabs: { id: LedgerTab; label: string; href: string }[] = [
    { id: "ledger", label: "Ledger", href: `/workspace/${workspaceId}/ledger` },
    { id: "payments", label: "Payments", href: `/workspace/${workspaceId}/payments` },
    { id: "credit-approvals", label: "Credit limit approvals", href: `/workspace/${workspaceId}/credit-approvals` },
  ];

  const columns: ColumnDef<(typeof DEMO_LEDGER_ACCOUNTS)[number]>[] = [
    { key: "party", header: "Party Name", sortable: true },
    { key: "type", header: "Account Type" },
    { key: "creditLimitInr", header: "Credit Limit", align: "right", render: (r) => formatInr(r.creditLimitInr) },
    { key: "outstandingInr", header: "Outstanding", align: "right", render: (r) => formatInr(r.outstandingInr) },
    { key: "ageing", header: "Ageing Bucket" },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge tone={r.status === "Healthy" ? "success" : r.status === "Near Limit" ? "warning" : "primary"}>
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
            <h1 className="text-2xl font-semibold sm:text-3xl">Billing and dues</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              A sample of who owes you, and whom you owe.
            </p>
          </div>
          <Button size="sm" variant="accent" onClick={() => setPaymentOpen(true)}>
            <Plus className="h-4 w-4" /> Record payment
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="Total Receivables"
            value={demo ? "₹4,23,500" : "—"}
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard label="Total Payables" value={demo ? "₹4,12,000" : "—"} icon={<IndianRupee className="h-5 w-5" />} />
          <KpiCard label="Overdue > 30 Days" value={demo ? "1 Account" : "0"} tone="warning" />
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link key={t.id} href={t.href} className={cn("pill", activeTab === t.id && "pill-on")}>
              {t.label}
            </Link>
          ))}
        </div>

        {activeTab === "credit-approvals" ? (
          <ApprovalCard
            title="Credit Limit Override: Venkateswara Rythu Depot"
            requester="Billing Validation Rule"
            impact="Increase temporary limit from ₹2,50,000 to ₹3,00,000"
            details="Customer has 0% dishonoured cheques over 18 months; Kharif peak order pending."
          />
        ) : (
          <DataTable data={accounts} columns={columns} />
        )}

        <Dialog
          open={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          title="Record Payment Receipt"
          description="This is a sample form. Nothing is saved."
        >
          <div className="space-y-3 text-sm">
            <div>
              <label htmlFor="f-party-name" className="mb-1.5 block text-[13px] font-medium">
                Party Name
              </label>
              <Input id="f-party-name" placeholder="Venkateswara Rythu Depot" />
            </div>
            <div>
              <label htmlFor="f-amount-inr" className="mb-1.5 block text-[13px] font-medium">
                Amount (INR)
              </label>
              <Input id="f-amount-inr" type="number" placeholder="25000" />
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setPaymentOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setPaymentOpen(false)}>Save Preview</Button>
            </div>
          </div>
        </Dialog>
      </div>
    </WorkspaceLayout>
  );
}
