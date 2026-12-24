"use client";

import React, { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import type { DocumentDetail, DocumentHeader, DocumentKind } from "@/lib/api/commerce";
import { formatInr } from "@/lib/utilities/cn";
import { DocumentEditor } from "./DocumentEditor";
import { BillPayments } from "./Payments";
import { BORDER, LiveShell, Loaded, MUTED, Notice, PageHead, day, errorText, qty, useBusiness, useLoad } from "./shared";

export function DetailDialog({ kind, id, onClose, onChanged }: { kind: DocumentKind; id: string; onClose: () => void; onChanged: () => void }) {
  const { api, can } = useBusiness();
  const state = useLoad(useCallback(() => api.document(kind, id), [api, kind, id]));
  const doc = state.data?.purchase ?? state.data?.sale;
  const [reversing, setReversing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const allowed = can(kind === "sales" ? "orders.cancel" : "purchases.reverse");
  return (
    <Dialog
      open
      onClose={onClose}
      title={doc ? `${kind === "sales" ? "Sale" : "Purchase"} ${doc.number}` : "Loading…"}
      description={doc ? `${day(doc.doc_date)} · ${doc.party_name ?? "Walk-in customer"}` : undefined}
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <Loaded state={state}>
        {doc && (
          <div className="space-y-4 text-sm">
            {doc.status === "reversed" && <Notice tone="error">Reversed: {doc.reversal_reason}</Notice>}
            <ul className={`divide-y ${BORDER}`}>
              {doc.items.map((i, n) => (
                <li key={n} className="flex justify-between gap-3 py-2">
                  <div>
                    <p className="font-medium">{i.product_name}</p>
                    <p className={`text-xs ${MUTED}`}>
                      {i.batch_no !== "-" && `Batch ${i.batch_no} · `}
                      {i.expiry_date && `Exp ${day(i.expiry_date)} · `}
                      {qty(i.qty)} {i.unit} × {formatInr(Number(i.unit_price))}
                    </p>
                  </div>
                  <span className="tabular-nums">{formatInr(Number(i.line_total))}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 text-right">
              {Number(doc.discount ?? 0) > 0 && (
                <p>
                  Items {formatInr(Number(doc.subtotal))}, discount {formatInr(Number(doc.discount))}
                </p>
              )}
              <p className="text-base font-semibold">Total {formatInr(Number(doc.total))}</p>
            </div>
            {kind === "sales" && (
              <BillPayments
                sale={doc}
                onChanged={() => {
                  state.reload();
                  onChanged();
                }}
              />
            )}
            {doc.note && <p>Note: {doc.note}</p>}
            {error && <Notice tone="error">{error}</Notice>}
            {allowed && doc.status === "posted" && !reversing && (
              <Button variant="outline" size="sm" onClick={() => setReversing(true)}>
                {kind === "sales" ? "Reverse sale and refund" : "Reverse purchase"}
              </Button>
            )}
            {reversing && (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api.reverse(kind, id, reason);
                    setReversing(false);
                    setError(null);
                    state.reload();
                    onChanged();
                  } catch (err) {
                    setError(errorText(err));
                  }
                }}
              >
                <Input
                  className="flex-1"
                  required
                  minLength={3}
                  autoFocus
                  placeholder="Reason for reversing the whole bill"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <Button type="submit" variant="danger">
                  Reverse and correct stock
                </Button>
              </form>
            )}
          </div>
        )}
      </Loaded>
    </Dialog>
  );
}

function Documents({ kind }: { kind: DocumentKind }) {
  const { api, can } = useBusiness();
  const sales = kind === "sales";
  const list = useLoad(useCallback(() => api.documents(kind), [api, kind]));
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [saved, setSaved] = useState<DocumentDetail | null>(null);

  if (editing) {
    return (
      <DocumentEditor
        kind={kind}
        onCancel={() => setEditing(false)}
        onSaved={(doc) => {
          setSaved(doc);
          setEditing(false);
          list.reload();
        }}
      />
    );
  }
  const columns: ColumnDef<DocumentHeader>[] = [
    {
      key: "number",
      header: "Number",
      sortable: true,
      render: (d) => (
        <button type="button" className="font-medium text-accent-brand hover:underline" onClick={() => setOpenId(d.id)}>
          {d.number}
        </button>
      ),
    },
    { key: "doc_date", header: "Date", sortable: true, render: (d) => day(d.doc_date) },
    {
      key: "party_name",
      header: sales ? "Customer" : "Supplier",
      sortable: true,
      render: (d) => d.party_name ?? "Walk-in customer",
    },
    { key: "line_count", header: "Lines", align: "right" },
    { key: "total", header: "Total", align: "right", sortable: true, render: (d) => formatInr(Number(d.total)) },
    {
      key: "status",
      header: "Status",
      render: (d) =>
        d.status === "reversed" ? (
          <Badge tone="error">Reversed</Badge>
        ) : d.paid !== undefined && Number(d.paid) < Number(d.total) ? (
          <Badge tone="warning">Due {formatInr(Number(d.total) - Number(d.paid))}</Badge>
        ) : (
          <Badge tone="success">{sales ? "Paid" : "Saved"}</Badge>
        ),
    },
  ];
  return (
    <>
      <PageHead
        title={sales ? "Sales" : "Purchases"}
        hint={sales ? "Each sale reduces stock, earliest expiry first." : "Each purchase adds stock with its batch and expiry."}
      >
        {can(sales ? "orders.create" : "purchases.create") && (
          <Button
            variant="accent"
            onClick={() => {
              setSaved(null);
              setEditing(true);
            }}
          >
            <Plus className="h-4 w-4" /> New {sales ? "sale" : "purchase"}
          </Button>
        )}
      </PageHead>
      {saved && (
        <Notice tone="success">
          {saved.number} saved for {formatInr(Number(saved.total))}. Stock is updated.{" "}
          <button type="button" className="font-medium underline" onClick={() => setOpenId(saved.id)}>
            Open {sales ? "and print" : ""}
          </button>
        </Notice>
      )}
      <Loaded state={list}>
        <DataTable
          data={list.data?.[kind] ?? []}
          columns={columns}
          pageSize={15}
          emptyTitle={sales ? "No sales yet" : "No purchases yet"}
          emptyDescription={sales ? "Your first sale will appear here." : "Record a purchase to add stock."}
        />
      </Loaded>
      {openId && <DetailDialog kind={kind} id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </>
  );
}

export function LiveDocuments({ workspaceId, kind }: { workspaceId: string; kind: DocumentKind }) {
  return (
    <LiveShell workspaceId={workspaceId}>
      <Documents kind={kind} />
    </LiveShell>
  );
}
