"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileUp, Plus, QrCode, Search } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { getIndustryConfig } from "@/config/industries";
import type { Batch, Movement, Product } from "@/lib/api/commerce";
import { cn, formatInr } from "@/lib/utilities/cn";
import { ImportDialog, LabelDialog } from "./ProductDialogs";
import { ProductForm } from "./ProductForm";
import { PhoneScanner } from "./PhoneScanner";
import { Field, LiveShell, Loaded, MUTED, Notice, PageHead, day, errorText, qty, useBusiness, useLoad } from "./shared";

export type StockTab = "products" | "inventory" | "batches" | "warehouses" | "movements";

const EXPIRY_BADGE = {
  ok: null,
  expiring: <Badge tone="warning">Expiring soon</Badge>,
  expired: <Badge tone="error">Expired</Badge>,
};

const MOVEMENT_NAMES: Record<string, string> = {
  opening: "Opening stock",
  purchase: "Purchase",
  sale: "Sale",
  adjustment: "Correction",
  purchase_reversal: "Purchase reversed",
  sale_reversal: "Sale reversed",
};

function Catalogue() {
  const { api, can } = useBusiness();
  // The search box in the top bar opens this page with ?q=
  const asked = useSearchParams().get("q") ?? "";
  const [typed, setTyped] = useState(asked);
  const [query, setQuery] = useState(asked);
  const [archived, setArchived] = useState(false);
  const [form, setForm] = useState<{ product?: Product; code?: string } | null>(null);
  const [label, setLabel] = useState<Product | null>(null);
  const [importing, setImporting] = useState(false);
  useEffect(() => setTyped(asked), [asked]);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed), 250);
    return () => clearTimeout(timer);
  }, [typed]);
  const list = useLoad(useCallback(() => api.products(query, archived), [api, query, archived]));

  const columns: ColumnDef<Product>[] = [
    {
      key: "name",
      header: "Product",
      sortable: true,
      render: (p) => (
        <div>
          <p className="font-medium">{p.name}</p>
          <p className={`text-xs ${MUTED}`}>
            {p.sku}
            {p.aliases && ` · ${p.aliases}`}
          </p>
        </div>
      ),
    },
    {
      key: "stock",
      header: "Can sell",
      align: "right",
      sortable: true,
      render: (p) => `${qty(p.stock)} ${p.unit}`,
    },
    {
      key: "sale_price",
      header: "Price",
      align: "right",
      sortable: true,
      render: (p) => formatInr(Number(p.sale_price)),
    },
    { key: "next_expiry", header: "Next expiry", sortable: true, render: (p) => day(p.next_expiry) },
    {
      key: "low_stock",
      header: "Status",
      render: (p) =>
        !p.is_active ? (
          <Badge>Archived</Badge>
        ) : Number(p.stock) === 0 ? (
          <Badge tone="error">Out of stock</Badge>
        ) : p.low_stock ? (
          <Badge tone="warning">Low stock</Badge>
        ) : (
          <Badge tone="success">In stock</Badge>
        ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (p) =>
        can("products.update") && (
          <span className="inline-flex gap-1">
            <Button size="sm" variant="ghost" aria-label={`QR label for ${p.name}`} onClick={() => setLabel(p)}>
              <QrCode className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setForm({ product: p })}>
              Edit
            </Button>
          </span>
        ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-light-outline" />
          <Input
            className="pl-9"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search name, local name, SKU or barcode"
          />
        </div>
        <PhoneScanner
          onScan={(e) => {
            if (e.match) setTyped(e.match.product.sku);
            else if (can("products.create")) setForm({ code: e.code });
            else setTyped(e.code);
          }}
        />
        {can("products.create") && (
          <>
            <Button size="sm" variant="outline" onClick={() => setImporting(true)}>
              <FileUp className="h-4 w-4" /> Import Excel
            </Button>
            <Button size="sm" variant="accent" onClick={() => setForm({})}>
              <Plus className="h-4 w-4" /> Add product
            </Button>
          </>
        )}
        <label className={`flex items-center gap-2 text-sm ${MUTED}`}>
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archived
        </label>
      </div>
      <Loaded state={list}>
        <DataTable
          data={list.data?.products ?? []}
          columns={columns}
          pageSize={15}
          emptyTitle={query ? "No matching products" : "No products yet"}
          emptyDescription={
            query ? "Try a shorter name or scan the barcode." : "Add a product or import your stock list from Excel."
          }
        />
        {list.data && list.data.total > list.data.products.length && (
          <p className={`text-sm ${MUTED}`}>
            Showing the first {list.data.products.length} of {list.data.total}. Search to find the rest.
          </p>
        )}
      </Loaded>
      {form && (
        <ProductForm
          key={form.product?.id ?? form.code ?? "new"}
          {...form}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            list.reload();
          }}
        />
      )}
      {label && <LabelDialog product={label} onClose={() => setLabel(null)} />}
      {importing && <ImportDialog onClose={() => setImporting(false)} onSaved={list.reload} />}
    </>
  );
}

function CountDialog({ batch, onClose, onSaved }: { batch: Batch; onClose: () => void; onSaved: () => void }) {
  const { api } = useBusiness();
  const [counted, setCounted] = useState(String(Number(batch.qty_on_hand)));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Correct stock: ${batch.product_name}`}
      description={`Batch ${batch.batch_no}. The system shows ${qty(batch.qty_on_hand)} ${batch.unit}.`}
    >
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api.adjust(batch.id, counted, reason);
            onSaved();
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
      >
        <Field label="Quantity you counted">
          <Input
            type="number"
            min={0}
            step="0.001"
            required
            value={counted}
            onChange={(e) => setCounted(e.target.value)}
          />
        </Field>
        <Field label="Reason">
          <Input
            required
            minLength={3}
            value={reason}
            placeholder="Damaged, expired and removed, count mistake…"
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Save correction
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Batches() {
  const { api, can } = useBusiness();
  const list = useLoad(useCallback(() => api.batches(), [api]));
  const [editing, setEditing] = useState<Batch | null>(null);
  const columns: ColumnDef<Batch>[] = [
    { key: "product_name", header: "Product", sortable: true },
    { key: "batch_no", header: "Batch", sortable: true },
    {
      key: "expiry_date",
      header: "Expiry",
      sortable: true,
      render: (b) => (
        <span className="inline-flex items-center gap-2">
          {day(b.expiry_date)} {EXPIRY_BADGE[b.status]}
        </span>
      ),
    },
    {
      key: "qty_on_hand",
      header: "Quantity",
      align: "right",
      sortable: true,
      render: (b) => `${qty(b.qty_on_hand)} ${b.unit}`,
    },
    ...(can("purchases.read")
      ? [
          {
            key: "cost_price",
            header: "Cost",
            align: "right" as const,
            render: (b: Batch) => formatInr(Number(b.cost_price)),
          },
        ]
      : []),
    {
      key: "actions",
      header: "",
      align: "right",
      render: (b) =>
        can("inventory.adjust") && (
          <Button size="sm" variant="ghost" onClick={() => setEditing(b)}>
            Correct
          </Button>
        ),
    },
  ];
  return (
    <Loaded state={list}>
      <DataTable
        data={list.data?.batches ?? []}
        columns={columns}
        pageSize={15}
        emptyTitle="No stock yet"
        emptyDescription="Stock appears here after a purchase or an Excel import."
      />
      {editing && (
        <CountDialog
          batch={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
    </Loaded>
  );
}

export function StockAlerts() {
  const { api } = useBusiness();
  const alerts = useLoad(useCallback(() => api.alerts(), [api]));
  const box =
    "rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 dark:border-dark-outline-variant dark:bg-dark-surface-container-low";
  return (
    <Loaded state={alerts}>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={box}>
          <h2 className="mb-3 text-lg font-semibold">Low stock ({alerts.data?.low_stock.length ?? 0})</h2>
          {!alerts.data?.low_stock.length && <p className={`text-sm ${MUTED}`}>Nothing is running low.</p>}
          <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {alerts.data?.low_stock.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span>{p.name}</span>
                <strong className="shrink-0">
                  {qty(p.stock)} {p.unit}
                </strong>
              </li>
            ))}
          </ul>
        </section>
        <section className={box}>
          <h2 className="mb-3 text-lg font-semibold">Expiring within 60 days ({alerts.data?.expiring.length ?? 0})</h2>
          {!alerts.data?.expiring.length && <p className={`text-sm ${MUTED}`}>No stock is close to expiry.</p>}
          <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {alerts.data?.expiring.map((b) => (
              <li key={b.id} className="flex flex-wrap justify-between gap-x-3">
                <span>
                  {b.product_name} <span className={MUTED}>batch {b.batch_no}</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  {qty(b.qty_on_hand)} {b.unit}, {day(b.expiry_date)} {EXPIRY_BADGE[b.status]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Loaded>
  );
}

function Movements() {
  const { api } = useBusiness();
  const list = useLoad(useCallback(() => api.movements(), [api]));
  const columns: ColumnDef<Movement>[] = [
    { key: "created_at", header: "When", render: (m) => new Date(m.created_at).toLocaleString("en-IN") },
    { key: "product_name", header: "Product", sortable: true },
    { key: "batch_no", header: "Batch" },
    {
      key: "kind",
      header: "Reason",
      render: (m) => (
        <>
          {MOVEMENT_NAMES[m.kind] ?? m.kind} <span className={MUTED}>{m.reference ?? m.note}</span>
        </>
      ),
    },
    {
      key: "qty",
      header: "Change",
      align: "right",
      render: (m) => `${Number(m.qty) > 0 ? "+" : ""}${qty(m.qty)} ${m.unit}`,
    },
  ];
  return (
    <Loaded state={list}>
      <DataTable
        data={list.data?.movements ?? []}
        columns={columns}
        pageSize={20}
        emptyTitle="No stock changes yet"
        emptyDescription="Every purchase, sale and correction is listed here."
      />
    </Loaded>
  );
}

export function LiveProducts({ workspaceId, activeTab }: { workspaceId: string; activeTab: StockTab }) {
  const base = `/workspace/${workspaceId}`;
  const tabs = [
    { id: "products", label: "Products", href: `${base}/products` },
    { id: "inventory", label: "Alerts", href: `${base}/inventory` },
    { id: "batches", label: "Batches & expiry", href: `${base}/inventory/batches` },
    { id: "movements", label: "Stock history", href: `${base}/inventory/movements` },
  ];
  return (
    <LiveShell workspaceId={workspaceId}>
      <StockHead />
      <nav className="flex flex-wrap gap-2" aria-label="Stock sections">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={activeTab === t.id ? "page" : undefined}
            className={cn("pill", activeTab === t.id && "pill-on")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {activeTab === "products" && (
        <Suspense fallback={null}>
          <Catalogue />
        </Suspense>
      )}
      {activeTab === "inventory" && <StockAlerts />}
      {activeTab === "batches" && <Batches />}
      {activeTab === "movements" && <Movements />}
      {activeTab === "warehouses" && (
        <p className={`text-sm ${MUTED}`}>Separate warehouses are not available yet. All stock is kept in one place.</p>
      )}
    </LiveShell>
  );
}

function StockHead() {
  const { industry } = useBusiness();
  return (
    <PageHead
      title="Products & stock"
      hint={`${getIndustryConfig(industry).name}: what you have, and what needs attention.`}
    />
  );
}
