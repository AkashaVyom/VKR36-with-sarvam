"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Due, PaymentMethod, PaymentRow, ShopDetails } from "@/lib/api/commerce";
import { cn, formatInr } from "@/lib/utilities/cn";
import { DetailDialog } from "./LiveDocuments";
import { METHODS } from "./Payments";
import {
  BORDER,
  PANEL,
  Field,
  LiveShell,
  Loaded,
  MUTED,
  Notice,
  PageHead,
  day,
  errorText,
  useBusiness,
  useLoad,
} from "./shared";

export type BillingTab = "dues" | "payments" | "collection" | "settings";
const TABS: { id: BillingTab; label: string; permission: string }[] = [
  { id: "dues", label: "Customer dues", permission: "ledger.read" },
  { id: "collection", label: "Daily collection", permission: "payments.read" },
  { id: "payments", label: "All payments", permission: "payments.read" },
  { id: "settings", label: "Payment settings", permission: "business.settings.manage" },
];

function Dues() {
  const { api } = useBusiness();
  const list = useLoad(useCallback(() => api.dues(), [api]));
  const [open, setOpen] = useState<string | null>(null);
  const dues = list.data?.dues ?? [];
  const columns: ColumnDef<Due>[] = [
    {
      key: "name",
      header: "Customer",
      sortable: true,
      render: (d) => (
        <>
          {d.name ?? "Walk-in customer"}
          {d.phone && (
            <a className={`block text-xs underline ${MUTED}`} href={`tel:${d.phone}`}>
              {d.phone}
            </a>
          )}
        </>
      ),
    },
    { key: "number", header: "Bill" },
    { key: "doc_date", header: "Date", sortable: true, render: (d) => day(d.doc_date) },
    { key: "total", header: "Bill total", align: "right", render: (d) => formatInr(Number(d.total)) },
    { key: "due", header: "Due", align: "right", render: (d) => <strong>{formatInr(Number(d.due))}</strong> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (d) => (
        <Button size="sm" variant="outline" onClick={() => setOpen(d.id)}>
          Open
        </Button>
      ),
    },
  ];
  return (
    <Loaded state={list}>
      <p className="text-lg font-semibold">Total due {formatInr(dues.reduce((sum, d) => sum + Number(d.due), 0))}</p>
      <DataTable
        data={dues}
        columns={columns}
        pageSize={15}
        emptyTitle="Nobody owes you money"
        emptyDescription="Sales saved without full payment appear here."
      />
      {open && <DetailDialog kind="sales" id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </Loaded>
  );
}

function Collection() {
  const { api } = useBusiness();
  const [date, setDate] = useState("");
  const state = useLoad(useCallback(() => api.collection(date), [api, date]));
  return (
    <>
      <Field label="Day" className="w-48">
        <Input type="date" value={date || (state.data?.day ?? "")} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Loaded state={state}>
        <dl className={`max-w-md divide-y rounded-lg border ${BORDER} ${PANEL}`}>
          {(Object.keys(METHODS) as PaymentMethod[]).map((m) => (
            <div key={m} className="flex justify-between px-4 py-2">
              <dt>{METHODS[m]}</dt>
              <dd className="tabular-nums">{formatInr(Number(state.data?.methods[m] ?? 0))}</dd>
            </div>
          ))}
          <div className="flex justify-between px-4 py-2 font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatInr(Number(state.data?.total ?? 0))}</dd>
          </div>
        </dl>
        <p className={`text-xs ${MUTED}`}>Refunds made on this day are already subtracted.</p>
      </Loaded>
    </>
  );
}

function AllPayments() {
  const { api } = useBusiness();
  const list = useLoad(useCallback(() => api.payments(), [api]));
  const columns: ColumnDef<PaymentRow>[] = [
    { key: "number", header: "Receipt" },
    { key: "pay_date", header: "Date", sortable: true, render: (p) => day(p.pay_date) },
    { key: "party_name", header: "Customer", render: (p) => p.party_name ?? "Walk-in customer" },
    { key: "sale_number", header: "Bill" },
    { key: "method", header: "Paid by", render: (p) => METHODS[p.method] },
    { key: "reference", header: "Reference" },
    { key: "amount", header: "Amount", align: "right", render: (p) => formatInr(Number(p.amount)) },
  ];
  return (
    <Loaded state={list}>
      <DataTable
        data={list.data?.payments ?? []}
        columns={columns}
        pageSize={20}
        emptyTitle="No payments yet"
        emptyDescription="Payments taken on sales appear here."
      />
    </Loaded>
  );
}

function SettingsForm({ shop }: { shop: ShopDetails }) {
  const { api } = useBusiness();
  const [upi, setUpi] = useState(shop.upi_id ?? "");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const { public_enabled, public_show_price, public_chat, public_daily_messages } = shop;
        api
          .saveShop({
            upi_id: upi.trim() || null,
            public_enabled,
            public_show_price,
            public_chat,
            public_daily_messages,
          })
          .then(() => setMessage({ tone: "success", text: "Saved. Make a ₹1 test payment to check the QR code." }))
          .catch((err: unknown) =>
            setMessage({
              tone: "error",
              text:
                errorText(err) === "Request validation failed"
                  ? "Enter a UPI ID such as shopname@okbank."
                  : errorText(err),
            }),
          );
      }}
    >
      <Field label="Shop UPI ID">
        <Input value={upi} placeholder="shopname@okbank" onChange={(e) => setUpi(e.target.value)} />
      </Field>
      <p className={`text-xs ${MUTED}`}>
        Customers&apos; money goes straight to this UPI ID. Card payments are taken on your own card machine, and VKR36
        only records them.
      </p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button type="submit">Save</Button>
    </form>
  );
}

function PaymentSettings() {
  const { api } = useBusiness();
  const shop = useLoad(useCallback(() => api.shop(), [api]));
  return <Loaded state={shop}>{shop.data && <SettingsForm shop={shop.data} />}</Loaded>;
}

function Billing({ initialTab }: { initialTab: BillingTab }) {
  const { can, code } = useBusiness();
  const tabs = TABS.filter((t) => can(t.permission));
  const [tab, setTab] = useState(initialTab);
  return (
    <>
      <PageHead title="Billing & dues" hint="Money received, and who still has to pay.">
        <Link href={`/workspace/${code}/orders`} className={buttonClass({ variant: "accent" })}>
          New bill
        </Link>
      </PageHead>
      {!tabs.length && <p>Your role can&apos;t see payments.</p>}
      <nav className="flex flex-wrap gap-2" aria-label="Billing sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
            className={cn("pill", tab === t.id && "pill-on")}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {tabs.some((t) => t.id === tab) && (
        <>
          {tab === "dues" && <Dues />}
          {tab === "collection" && <Collection />}
          {tab === "payments" && <AllPayments />}
          {tab === "settings" && <PaymentSettings />}
        </>
      )}
    </>
  );
}

export function LiveBilling({ workspaceId, tab }: { workspaceId: string; tab: BillingTab }) {
  return (
    <LiveShell workspaceId={workspaceId}>
      <Billing initialTab={tab} />
    </LiveShell>
  );
}
