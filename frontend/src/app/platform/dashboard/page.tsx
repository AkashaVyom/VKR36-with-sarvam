"use client";

import React, { useEffect, useState } from "react";
import { statusName } from "@/config/roles";
import Link from "next/link";
import { Activity, Building2, Database, ShieldCheck, Users } from "lucide-react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { KpiCard } from "@/components/shared/KpiCard";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ApiClientError } from "@/lib/api/client";
import { platformApi, type PlatformOverview, type PlatformTenantSummary } from "@/lib/api/platform";

export default function PlatformDashboardPage() {
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [tenants, setTenants] = useState<PlatformTenantSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [ov, tn] = await Promise.all([platformApi.getOverview(), platformApi.listTenants()]);
        if (!active) return;
        setOverview(ov.data);
        setTenants(tn.data.tenants);
      } catch (err) {
        if (active) setErrorMsg(err instanceof ApiClientError ? err.message : "The overview could not be loaded.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const columns: ColumnDef<PlatformTenantSummary>[] = [
    { key: "business_name", header: "Business", sortable: true },
    {
      key: "industry_code",
      header: "Industry",
      render: (r) => <Badge tone="primary">{r.industry_code}</Badge>,
    },
    { key: "db_name", header: "Database" },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge tone={r.status === "active" ? "success" : r.status === "suspended" ? "warning" : "error"}>
          {statusName(r.status)}
        </Badge>
      ),
    },
  ];

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Platform overview</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              All businesses on VKR36 and the space they use.
            </p>
          </div>
          <Link href="/platform/tenants" className={buttonClass({ variant: "outline", size: "sm" })}>
            Manage businesses
          </Link>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="Businesses"
            value={overview ? String(overview.tenants.total) : "—"}
            delta={overview ? `${overview.tenants.active} active · ${overview.tenants.suspended} suspended` : "Loading"}
            icon={<Building2 className="h-5 w-5" />}
          />
          <KpiCard
            label="Business slots used"
            value={overview ? `${overview.capacity.used_slots} / ${overview.capacity.max_provisioned_tenants}` : "—"}
            delta={overview ? `${overview.capacity.remaining_slots} slots left` : "Loading"}
            tone="success"
            icon={<Database className="h-5 w-5" />}
          />
          <KpiCard
            label="Users"
            value={overview ? String(overview.users.total) : "—"}
            delta={overview ? `${overview.users.active} active` : "Loading"}
            icon={<Users className="h-5 w-5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <DataTable
              data={tenants}
              columns={columns}
              emptyTitle="No businesses yet"
              emptyDescription="A business appears here after its owner adds it."
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" /> Good to know
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">AI use</p>
                <p className="mt-1">{overview?.ai_usage.message || "Not measured yet."}</p>
              </div>
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">Phone calls</p>
                <p className="mt-1">{overview?.calling_usage.message || "Not connected yet."}</p>
              </div>
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                  <Activity className="mr-1 inline h-3.5 w-3.5" /> Separate data
                </p>
                <p className="mt-1">Each business has its own database. Platform admins can’t open its records.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PlatformLayout>
  );
}
