"use client";

import React, { useCallback } from "react";
import Link from "next/link";
import { IndianRupee, Package, ShoppingCart } from "lucide-react";
import { KpiCard } from "@/components/shared/KpiCard";
import { buttonClass } from "@/components/ui/Button";
import { formatInr } from "@/lib/utilities/cn";
import { StockAlerts } from "./LiveProducts";
import { LiveShell, Loaded, PageHead, day, useBusiness, useLoad } from "./shared";

function Overview() {
  const { api, code, name, can } = useBusiness();
  const summary = useLoad(useCallback(() => api.summary(), [api]));
  const s = summary.data;
  const bills = (n: number) => `${n} ${n === 1 ? "bill" : "bills"}`;
  return (
    <>
      <PageHead title={name} hint={s ? `Today, ${day(s.date)}` : "Today"}>
        {can("purchases.create") && (
          <Link href={`/workspace/${code}/purchases`} className={buttonClass({ variant: "outline" })}>
            Purchases
          </Link>
        )}
        <Link href={`/workspace/${code}/orders`} className={buttonClass({ variant: "accent" })}>
          Sales
        </Link>
      </PageHead>
      <Loaded state={summary}>
        {s && (
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="Sales today"
              value={formatInr(Number(s.today_sales))}
              delta={bills(s.today_count)}
              icon={<IndianRupee className="h-5 w-5" />}
            />
            <KpiCard
              label="Sales this month"
              value={formatInr(Number(s.month_sales))}
              delta={bills(s.month_count)}
              icon={<ShoppingCart className="h-5 w-5" />}
            />
            <KpiCard label="Products" value={String(s.products)} icon={<Package className="h-5 w-5" />} />
          </div>
        )}
      </Loaded>
      {can("inventory.read") && <StockAlerts />}
    </>
  );
}

export function LiveDashboard({ workspaceId }: { workspaceId: string }) {
  return (
    <LiveShell workspaceId={workspaceId}>
      <Overview />
    </LiveShell>
  );
}
