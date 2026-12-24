"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Dialog } from "@/components/ui/Dialog";
import { DEMO_PRODUCTS, DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { getIndustryConfig } from "@/config/industries";
import { isDemoModeEnabled } from "@/lib/api/client";
import { formatInr } from "@/lib/utilities/cn";
import { cn } from "@/lib/utilities/cn";

type SubTab = "products" | "inventory" | "batches" | "warehouses" | "movements";

export function ProductsInventoryView({ workspaceId, activeTab }: { workspaceId: string; activeTab: SubTab }) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const industryCfg = getIndustryConfig(ws?.industry);
  const asked = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(asked);
  useEffect(() => setQuery(asked), [asked]);
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const products = isDemoModeEnabled() ? DEMO_PRODUCTS : [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.sku.toLowerCase().includes(query.toLowerCase()) ||
        p.aliases.toLowerCase().includes(query.toLowerCase()),
    );
  }, [query]);

  const tabs: { id: SubTab; label: string; href: string }[] = [
    { id: "products", label: "Product Catalogue", href: `/workspace/${workspaceId}/products` },
    { id: "inventory", label: "Stock Overview", href: `/workspace/${workspaceId}/inventory` },
    { id: "batches", label: "Batches & Expiry", href: `/workspace/${workspaceId}/inventory/batches` },
    { id: "warehouses", label: "Warehouses", href: `/workspace/${workspaceId}/inventory/warehouses` },
    { id: "movements", label: "Stock Movements", href: `/workspace/${workspaceId}/inventory/movements` },
  ];

  const columns: ColumnDef<(typeof DEMO_PRODUCTS)[number]>[] = [
    { key: "sku", header: "SKU", sortable: true },
    {
      key: "name",
      header: "Product and local names",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium">{r.name}</p>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{r.aliases}</p>
        </div>
      ),
    },
    { key: "batch", header: industryCfg.batchLabel },
    { key: "expiry", header: "Expiry Date", sortable: true },
    { key: "stock", header: "Available", align: "right", render: (r) => `${r.stock} ${r.unit}` },
    { key: "rateInr", header: "Rate", align: "right", render: (r) => formatInr(r.rateInr) },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge tone={r.status === "In Stock" ? "success" : "warning"}>{r.status}</Badge>,
    },
  ];

  return (
    <WorkspaceLayout workspaceId={workspaceId} industry={ws?.industry} workspaceName={ws?.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Products & Inventory ({industryCfg.name})</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              A sample product list with batches and expiry.
            </p>
          </div>
          <Button size="sm" variant="accent" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Product / Adjustment
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link key={t.id} href={t.href} className={cn("pill", activeTab === t.id && "pill-on")}>
              {t.label}
            </Link>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-light-outline" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a name, local name or SKU"
            className="pl-9"
          />
        </div>

        <DataTable data={filtered} columns={columns} />

        <Dialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`New ${industryCfg.name} Product`}
          description="This is a sample form. Nothing is saved."
        >
          <div className="space-y-3 text-sm">
            <div>
              <label htmlFor="f-product-name" className="mb-1.5 block text-[13px] font-medium">
                Product Name
              </label>
              <Input id="f-product-name" placeholder="Enter product name" />
            </div>
            {industryCfg.customProductFields.map((f) => (
              <div key={f.key}>
                <label className="mb-1.5 block text-[13px] font-medium">{f.label}</label>
                <Input placeholder={f.placeholder} />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setModalOpen(false)}>Save</Button>
            </div>
          </div>
        </Dialog>
      </div>
    </WorkspaceLayout>
  );
}
