"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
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

export function ProductsInventoryView({
  workspaceId,
  activeTab,
}: {
  workspaceId: string;
  activeTab: SubTab;
}) {
  const ws = DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0];
  const industryCfg = getIndustryConfig(ws?.industry);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const products = isDemoModeEnabled() ? DEMO_PRODUCTS : [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.sku.toLowerCase().includes(query.toLowerCase()) ||
        p.aliases.toLowerCase().includes(query.toLowerCase())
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
      header: "Product & Multilingual Aliases",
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
            <h1 className="text-2xl font-bold">Products & Inventory ({industryCfg.name})</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Multilingual SKU matching (RapidFuzz + ChromaDB), batch/expiry control, and warehouse stock.
            </p>
          </div>
          <Button size="sm" variant="accent" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Product / Adjustment
          </Button>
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

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-light-outline" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, English/Telugu/Hindi alias..."
            className="pl-9"
          />
        </div>

        <DataTable data={filtered} columns={columns} />

        <Dialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`New ${industryCfg.name} Product`}
          description="Industry-configured fields (Phase 03 backend /api/v1/products)."
        >
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Product Name</label>
              <Input placeholder="Enter product name" />
            </div>
            {industryCfg.customProductFields.map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-medium">{f.label}</label>
                <Input placeholder={f.placeholder} />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={() => setModalOpen(false)}>Save Draft (Preview)</Button>
            </div>
          </div>
        </Dialog>
      </div>
    </WorkspaceLayout>
  );
}
