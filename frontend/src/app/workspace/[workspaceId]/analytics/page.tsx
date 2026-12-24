"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { BarChart3, IndianRupee, Package, PhoneCall } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { NotReady } from "@/components/shared/WorkspaceSupportingView";
import { KpiCard } from "@/components/shared/KpiCard";
import { RevenueBarChart, TrendLineChart } from "@/components/charts/ChartWidgets";
import { Select } from "@/components/ui/Select";
import { DEMO_REVENUE_SERIES, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";

export default function BusinessAnalyticsPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const [range, setRange] = useState("7d");
  const series = DEMO_REVENUE_SERIES;

  if (!isDemoModeEnabled()) {
    return (
      <WorkspaceLayout workspaceId={workspaceId}>
        <NotReady
          title="Analytics are not ready yet"
          description="You can already see today’s and this month’s sales on the dashboard, and each day’s collection in billing."
          links={[
            { href: `/workspace/${workspaceId}/dashboard`, label: "Open dashboard" },
            { href: `/workspace/${workspaceId}/billing`, label: "Billing & dues" },
          ]}
        />
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={ws?.industry} workspaceName={ws?.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Analytics</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Sample charts.</p>
          </div>
          <div className="w-40">
            <Select aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value)}>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Current Quarter</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Period Revenue"
            value={"₹12,34,000"}
            delta="+11.4%"
            trend="up"
            tone="success"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <KpiCard label="Inventory Fill Rate" value="94.2%" icon={<Package className="h-5 w-5" />} />
          <KpiCard label="AI Draft Accuracy" value="96.8%" icon={<BarChart3 className="h-5 w-5" />} />
          <KpiCard label="Voice Order Conversion" value="72.0%" icon={<PhoneCall className="h-5 w-5" />} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <TrendLineChart title="Sales Trajectory" data={series} />
          <RevenueBarChart title="Revenue vs Collections" data={series} />
        </div>
      </div>
    </WorkspaceLayout>
  );
}
