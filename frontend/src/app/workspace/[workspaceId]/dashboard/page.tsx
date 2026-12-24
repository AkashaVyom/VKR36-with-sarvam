"use client";

import React from "react";
import { statusName } from "@/config/roles";
import Link from "next/link";
import { useParams } from "next/navigation";
import { IndianRupee, ShoppingCart, AlertTriangle, Bot, Plus, PhoneCall, ArrowRight } from "lucide-react";
import { LiveDashboard } from "@/features/commerce/LiveDashboard";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { KpiCard } from "@/components/shared/KpiCard";
import { RevenueBarChart } from "@/components/charts/ChartWidgets";
import { ApprovalCard } from "@/components/shared/DomainWidgets";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { DEMO_ORDERS, DEMO_PRODUCTS, DEMO_REVENUE_SERIES, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { formatInr } from "@/lib/utilities/cn";

export default function WorkspaceDashboardPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  return isDemoModeEnabled() ? <DemoDashboard /> : <LiveDashboard workspaceId={workspaceId} />;
}

function DemoDashboard() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const demo = isDemoModeEnabled();

  const orders = demo ? DEMO_ORDERS : [];
  const lowStock = demo ? DEMO_PRODUCTS.filter((p) => p.stock < 50) : [];

  const orderCols: ColumnDef<(typeof DEMO_ORDERS)[number]>[] = [
    { key: "id", header: "Order ID", sortable: true },
    { key: "customer", header: "Dealer / Customer" },
    { key: "channel", header: "Channel" },
    { key: "amountInr", header: "Amount", align: "right", render: (r) => formatInr(r.amountInr) },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge tone={r.status.includes("approval") ? "warning" : r.status === "Invoiced" ? "success" : "accent"}>{statusName(r.status)}</Badge>
      ),
    },
  ];

  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={ws?.industry} workspaceName={ws?.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Dashboard</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {ws?.name}, sample data
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/workspace/${workspaceId}/orders`} className={buttonClass({ size: "sm", variant: "accent" })}>
              <Plus className="h-4 w-4" /> New Order
            </Link>
            <Link
              href={`/workspace/${workspaceId}/calling`}
              className={buttonClass({ size: "sm", variant: "outline" })}
            >
              <PhoneCall className="h-4 w-4" /> Calling Centre
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Weekly Sales"
            value={demo ? "₹12,34,000" : "—"}
            delta="+11.4% vs last week"
            trend="up"
            tone="success"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard
            label="Pending Orders"
            value={demo ? "14" : "0"}
            delta="3 AI-captured drafts"
            icon={<ShoppingCart className="h-5 w-5" />}
          />
          <KpiCard
            label="Low stock and expiry"
            value={String(lowStock.length)}
            delta="Earliest expiry sells first"
            tone="warning"
            icon={<AlertTriangle className="h-5 w-5" />}
          />
          <KpiCard
            label="Needs your approval"
            value={demo ? "2 Pending" : "0"}
            delta="From the AI agent"
            tone="warning"
            icon={<Bot className="h-5 w-5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <RevenueBarChart title="Sales vs Collections (6-Day Preview)" data={demo ? DEMO_REVENUE_SERIES : []} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Inventory & Batch Alerts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {lowStock.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-warning/40 bg-light-warning-container/40 p-3 text-xs dark:bg-dark-warning-container/30"
                >
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Batch {item.batch} • Stock:{" "}
                    <strong>
                      {item.stock} {item.unit}
                    </strong>{" "}
                    • Exp: {item.expiry}
                  </p>
                </div>
              ))}
              <Link
                href={`/workspace/${workspaceId}/inventory`}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-brand hover:underline"
              >
                View full inventory <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-base font-semibold">Recent Orders</h2>
            <DataTable data={orders} columns={orderCols} pageSize={5} />
          </div>
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Pending AI Approvals</h2>
            <ApprovalCard
              title="Credit Override: Venkateswara Rythu Depot"
              requester="Sarvam Voice Order Agent"
              impact="₹42,800 (Limit utilization 95%)"
              details="Dealer requested 60 bottles of Imidacloprid 17.8% SL on 15-day credit."
            />
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
