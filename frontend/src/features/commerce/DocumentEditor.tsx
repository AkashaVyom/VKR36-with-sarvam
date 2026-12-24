"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { Batch, DocumentDetail, DocumentKind, Party, Product, ScanMatch } from "@/lib/api/commerce";
import { formatInr } from "@/lib/utilities/cn";
import { PartyForm } from "./LiveParties";
import { PhoneScanner } from "./PhoneScanner";
import { PaymentPanel, cents, emptyPayment, type PaymentDraft } from "./Payments";
import { ProductForm } from "./ProductForm";
import { ProductPicker } from "./ProductPicker";
import { BORDER, Field, MUTED, Notice, PageHead, day, errorText, newKey, qty, useBusiness, useLoad } from "./shared";

interface Line {
  key: string;
  product: Product;
  qty: string;
  price: string;
  batchId: string; // sale: "" means earliest expiry first
  batchNo: string; // purchase
  expiry: string; // purchase
}

function BatchSelect({ line, onChange }: { line: Line; onChange: (id: string) => void }) {
  const { api } = useBusiness();
  const [batches, setBatches] = useState<Batch[]>([]);
  useEffect(() => {
    let live = true;
    api
      .product(line.product.id)
      .then((r) => live && setBatches(r.product.batches.filter((b) => Number(b.qty_on_hand) > 0 && b.status !== "expired")))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api, line.product.id]);
  return (
    <Select value={line.batchId} onChange={(e) => onChange(e.target.value)} aria-label={`Batch for ${line.product.name}`}>
      <option value="">Earliest expiry first</option>
      {batches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.batch_no} · {day(b.expiry_date)} · {qty(b.qty_on_hand)}
        </option>
      ))}
    </Select>
  );
}

/** One screen for a new purchase (stock goes up) or a new sale (stock goes down). */
export function DocumentEditor({
  kind,
  onCancel,
  onSaved,
}: {
  kind: DocumentKind;
  onCancel: () => void;
  onSaved: (doc: DocumentDetail) => void;
}) {
  const { api, can } = useBusiness();
  const buying = kind === "purchases";
  const partyKind = buying ? "suppliers" : "customers";
  const [lines, setLines] = useState<Line[]>([]);
  const [partyId, setPartyId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<PaymentDraft>(emptyPayment);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [creating, setCreating] = useState<string | null>(null);
  const [addingParty, setAddingParty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per bill, so a repeated save cannot move stock twice.
  const idempotencyKey = useRef("");
  if (!idempotencyKey.current) idempotencyKey.current = newKey();
  const parties = useLoad(useCallback(() => api.parties(partyKind), [api, partyKind]));

  const add = useCallback(
    ({ product, batch }: ScanMatch) => {
      setLines((current) => {
        const index = current.findIndex(
          (l) =>
            l.product.id === product.id &&
            (buying ? !batch || l.batchNo === batch.batch_no : l.batchId === (batch?.id ?? ""))
        );
        if (index >= 0) {
          return current.map((l, i) => (i === index ? { ...l, qty: String(Number(l.qty || 0) + 1) } : l));
        }
        return [
          ...current,
          {
            key: newKey(),
            product,
            qty: "1",
            price: buying ? (batch?.cost_price ?? "") : product.sale_price,
            batchId: buying ? "" : (batch?.id ?? ""),
            batchNo: batch?.batch_no ?? "",
            expiry: batch?.expiry_date ?? "",
          },
        ];
      });
    },
    [buying]
  );

  const noteUnknown = useCallback((code: string) => setUnknown((c) => (c.includes(code) ? c : [...c, code])), []);
  const patch = (key: string, change: Partial<Line>) =>
    setLines((c) => c.map((l) => (l.key === key ? { ...l, ...change } : l)));
  const subtotal = lines.reduce((sum, l) => sum + cents(Number(l.qty || 0) * Number(l.price || 0)), 0) / 100;
  const total = buying ? subtotal : (cents(subtotal) - cents(payment.discount)) / 100;

  async function link(code: string, product: Product) {
    try {
      await api.linkCode(product.id, code);
      setUnknown((c) => c.filter((x) => x !== code));
      add({ product, batch: null });
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function save() {
    setError(null);
    if (!lines.length) return setError("Add at least one product.");
    if (buying && !partyId) return setError("Choose the supplier.");
    const badQty = lines.find((l) => !(Number(l.qty) > 0));
    if (badQty) return setError(`Enter a quantity for ${badQty.product.name}.`);
    const noPrice = lines.find((l) => l.price === "" || Number(l.price) < 0);
    if (noPrice) return setError(`Enter a price for ${noPrice.product.name}.`);
    if (buying) {
      const missing = lines.find(
        (l) => (l.product.track_batches && !l.batchNo.trim()) || (l.product.track_expiry && !l.expiry)
      );
      if (missing) return setError(`Enter the batch and expiry for ${missing.product.name}.`);
    }
    const paying = payment.lines.filter((l) => Number(l.amount) > 0);
    if (!buying) {
      const due = cents(total) - paying.reduce((sum, l) => sum + cents(l.amount), 0);
      if (total < 0) return setError("The discount is more than the bill.");
      if (due < 0) return setError("The payments are more than the bill total.");
      if (due > 0 && !partyId) return setError("Choose a customer to leave part of the bill unpaid.");
    }
    setBusy(true);
    try {
      const items = lines.map((l) => ({
        product_id: l.product.id,
        qty: l.qty,
        unit_price: l.price,
        ...(buying ? { batch_no: l.batchNo || null, expiry_date: l.expiry || null } : { batch_id: l.batchId || null }),
      }));
      const result = await api.createDocument(kind, {
        idempotency_key: idempotencyKey.current,
        note: note || null,
        items,
        ...(buying
          ? { supplier_id: partyId, supplier_invoice_no: invoiceNo || null }
          : {
              customer_id: partyId || null,
              discount: payment.discount || "0",
              payments: paying.map((l) => ({ method: l.method, amount: l.amount, reference: l.reference || null })),
            }),
      });
      onSaved((result.purchase ?? result.sale)!);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead
        title={buying ? "New purchase" : "New sale"}
        hint={buying ? "Stock goes up when you save." : "Stock goes down when you save."}
      >
        <PhoneScanner onScan={(e) => (e.match ? add(e.match) : noteUnknown(e.code))} />
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={buying ? "Supplier *" : "Customer"}>
          <Select value={partyId} onChange={(e) => setPartyId(e.target.value)}>
            <option value="">{buying ? "Choose supplier" : "Walk-in customer"}</option>
            {parties.data?.[partyKind].map((p: Party) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.city ? `, ${p.city}` : ""}
              </option>
            ))}
          </Select>
        </Field>
        {can(`${partyKind}.manage`) && (
          <div className="flex items-end">
            <Button variant="outline" onClick={() => setAddingParty(true)}>
              Add {buying ? "supplier" : "customer"}
            </Button>
          </div>
        )}
        {buying && (
          <Field label="Supplier bill number">
            <Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} maxLength={64} />
          </Field>
        )}
      </div>

      <ProductPicker onPick={add} onUnknown={noteUnknown} />

      {unknown.map((code) => (
        <div key={code} className="space-y-3 rounded-lg border border-warning/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              Code <strong className="font-mono">{code}</strong> isn&apos;t linked to a product yet.
            </span>
            <span className="flex gap-2">
              {can("products.create") && (
                <Button size="sm" variant="outline" onClick={() => setCreating(code)}>
                  New product
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setUnknown((c) => c.filter((x) => x !== code))}>
                Ignore
              </Button>
            </span>
          </div>
          {can("products.update") && (
            <ProductPicker onPick={(m) => void link(code, m.product)} placeholder={`Search the product for code ${code}`} />
          )}
        </div>
      ))}

      {lines.length === 0 ? (
        <p className={`rounded-lg border border-dashed p-8 text-center text-sm ${BORDER} ${MUTED}`}>
          Scan or search to add products.
        </p>
      ) : (
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.key}>
              <Card>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{l.product.name}</p>
                      <p className={`text-xs ${MUTED}`}>
                        {l.product.sku} · {qty(l.product.stock)} {l.product.unit} in stock
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <strong className="mr-2 tabular-nums">{formatInr(Number(l.qty || 0) * Number(l.price || 0))}</strong>
                      {buying && l.product.track_batches && (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Add another batch of ${l.product.name}`}
                          title="Add another batch"
                          onClick={() =>
                            setLines((c) => [...c, { ...l, key: newKey(), qty: "1", batchNo: "", expiry: "" }])
                          }
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${l.product.name}`}
                        onClick={() => setLines((c) => c.filter((x) => x.key !== l.key))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <Field label={`Quantity (${l.product.unit})`}>
                      <Input
                        type="number"
                        min={0}
                        step="0.001"
                        value={l.qty}
                        onChange={(e) => patch(l.key, { qty: e.target.value })}
                      />
                    </Field>
                    <Field label={buying ? "Cost per unit (₹)" : "Price per unit (₹)"}>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={l.price}
                        onChange={(e) => patch(l.key, { price: e.target.value })}
                      />
                    </Field>
                    {buying && l.product.track_batches && (
                      <Field label="Batch number">
                        <Input value={l.batchNo} onChange={(e) => patch(l.key, { batchNo: e.target.value })} />
                      </Field>
                    )}
                    {buying && l.product.track_expiry && (
                      <Field label="Expiry date">
                        <Input type="date" value={l.expiry} onChange={(e) => patch(l.key, { expiry: e.target.value })} />
                      </Field>
                    )}
                    {!buying && l.product.track_batches && (
                      <Field label="Batch" className="sm:col-span-2">
                        <BatchSelect line={l} onChange={(id) => patch(l.key, { batchId: id })} />
                      </Field>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {!buying && lines.length > 0 && <PaymentPanel subtotal={subtotal} draft={payment} onChange={setPayment} />}

      <Field label="Note">
        <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <div className={`flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${BORDER}`}>
        <p className="text-lg font-semibold tabular-nums">
          Total {formatInr(total)} <span className={`text-xs font-normal ${MUTED}`}>GST is not calculated yet</span>
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="accent" onClick={() => void save()} disabled={busy}>
            {busy ? "Saving…" : buying ? "Save purchase" : "Save sale"}
          </Button>
        </div>
      </div>

      {creating && (
        <ProductForm
          code={creating}
          onClose={() => setCreating(null)}
          onSaved={(product) => {
            setUnknown((c) => c.filter((x) => x !== creating));
            setCreating(null);
            add({ product, batch: null });
          }}
        />
      )}
      {addingParty && (
        <PartyForm
          kind={partyKind}
          onClose={() => setAddingParty(false)}
          onSaved={(party) => {
            setAddingParty(false);
            parties.reload();
            setPartyId(party.id);
          }}
        />
      )}
    </>
  );
}
