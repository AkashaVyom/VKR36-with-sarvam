"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Building2, Database, IndianRupee, ShieldCheck, Users } from "lucide-react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { KpiCard } from "@/components/shared/KpiCard";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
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
        if (active) setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to load platform overview.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const columns: ColumnDef<PlatformTenantSummary>[] = [
    { key: "business_name", header: "Tenant Business", sortable: true },
    {
      key: "industry_code",
      header: "Industry",
      render: (r) => <Badge tone="primary">{r.industry_code}</Badge>,
    },
    { key: "db_name", header: "Dedicated PostgreSQL DB" },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge tone={r.status === "active" ? "success" : r.status === "suspended" ? "warning" : "error"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">Platform Super Admin</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Live master control plane: tenant DB provisioning, lifecycle, capacity, and governance.
            </p>
          </div>
          <Link href="/platform/tenants">
            <Button variant="outline" size="sm">Manage Tenants</Button>
          </Link>
        </div>

        {errorMsg && (
          <div className="rounded border border-danger/40 bg-danger/10 p-3 text-xs text-danger">{errorMsg}</div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Registered Tenants"
            value={overview ? String(overview.tenants.total) : "—"}
            delta={overview ? `${overview.tenants.active} active · ${overview.tenants.suspended} suspended` : "Loading"}
            icon={<Building2 className="h-5 w-5" />}
          />
          <KpiCard
            label="Provisioning Capacity"
            value={overview ? `${overview.capacity.used_slots} / ${overview.capacity.max_provisioned_tenants}` : "—"}
            delta={overview ? `${overview.capacity.remaining_slots} slots remaining` : "Neon Free Tier"}
            tone="success"
            icon={<Database className="h-5 w-5" />}
          />
          <KpiCard
            label="Central Users"
            value={overview ? String(overview.users.total) : "—"}
            delta={overview ? `${overview.users.active} active` : "Loading"}
            icon={<Users className="h-5 w-5" />}
          />
          <KpiCard
            label="Cash Expenditure"
            value="INR 0 / 300"
            delta="Within INR 300 Budget Cap"
            tone="success"
            icon={<IndianRupee className="h-5 w-5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <DataTable
              data={tenants}
              columns={columns}
              emptyTitle="No Tenant Records"
              emptyDescription="No business tenants registered in master database yet."
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" /> Unconfigured Modules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">AI Usage Telemetry</p>
                <p className="mt-1">{overview?.ai_usage.message || "Not configured (begins Phase 09)."}</p>
              </div>
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">Sarvam Voice Calling</p>
                <p className="mt-1">{overview?.calling_usage.message || "Not configured (begins Phase 11)."}</p>
              </div>
              <div className="rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant">
                <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                  <Activity className="mr-1 inline h-3.5 w-3.5" /> Strict Isolation
                </p>
                <p className="mt-1">Database-per-tenant enforced; platform admins cannot browse tenant business rows.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PlatformLayout>
  );
}
