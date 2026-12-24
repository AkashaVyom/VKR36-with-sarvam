"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Plus, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { DocumentDetail, PaymentMethod, ShopDetails } from "@/lib/api/commerce";
import { formatInr } from "@/lib/utilities/cn";
import { BORDER, PANEL, Field, MUTED, Notice, day, errorText, newKey, qty, useBusiness, useLoad } from "./shared";

export const METHODS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank: "Bank transfer",
  cheque: "Cheque",
};

/** Whole paise, so totals on screen match the server exactly. */
export function cents(value: string | number): number {
  return Math.round(Number(value || 0) * 100 + 1e-6);
}
const rupees = (paise: number) => (paise / 100).toFixed(2);

interface PaymentLine {
  key: string;
  method: PaymentMethod;
  amount: string;
  reference: string;
}
export interface PaymentDraft {
  discount: string;
  lines: PaymentLine[];
  received: string;
}
export const emptyPayment: PaymentDraft = { discount: "", lines: [], received: "" };

/** A standard UPI payment link. It opens any UPI app with the amount filled in. */
function UpiCode({ shop, amount, note }: { shop: ShopDetails; amount: string; note: string }) {
  const [image, setImage] = useState<string | null>(null);
  const link = shop.upi_id
    ? // The server accepts only safe characters in the ID, and some UPI apps need a plain "@".
      `upi://pay?pa=${shop.upi_id}&pn=${encodeURIComponent(shop.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`
    : null;
  useEffect(() => {
    let live = true;
    setImage(null);
    if (link) void QRCode.toDataURL(link, { width: 200, margin: 2 }).then((url) => live && setImage(url));
    return () => {
      live = false;
    };
  }, [link]);
  if (!link) {
    return (
      <p className={`text-xs ${MUTED}`}>Add your UPI ID in Billing & dues, Payment settings, to show a QR code here.</p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={`UPI QR code for ₹${amount}`} data-link={link} className="h-40 w-40 rounded-md" />
      )}
      <p className="max-w-xs text-sm">
        Customer scans to pay <strong>{formatInr(Number(amount))}</strong> to {shop.upi_id}. Check in your UPI app that
        the money arrived before saving. VKR36 can&apos;t confirm it.
      </p>
    </div>
  );
}

export function PaymentPanel({
  subtotal,
  draft,
  onChange,
}: {
  subtotal: number;
  draft: PaymentDraft;
  onChange: (draft: PaymentDraft) => void;
}) {
  const { api } = useBusiness();
  const shop = useLoad(useCallback(() => api.shop(), [api]));
  const total = cents(subtotal) - cents(draft.discount);
  const paid = draft.lines.reduce((sum, l) => sum + cents(l.amount), 0);
  const due = total - paid;
  const cash = draft.lines.filter((l) => l.method === "cash").reduce((sum, l) => sum + cents(l.amount), 0);
  const upi = draft.lines.find((l) => l.method === "upi" && cents(l.amount) > 0);
  const set = (change: Partial<PaymentDraft>) => onChange({ ...draft, ...change });
  const edit = (key: string, change: Partial<PaymentLine>) =>
    set({ lines: draft.lines.map((l) => (l.key === key ? { ...l, ...change } : l)) });
  const add = (method: PaymentMethod) =>
    set({ lines: [...draft.lines, { key: newKey(), method, amount: due > 0 ? rupees(due) : "", reference: "" }] });

  return (
    <section className={`space-y-4 rounded-lg border p-4 ${BORDER} ${PANEL}`} aria-label="Payment">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold">Payment</h2>
        <Field label="Discount (₹)" className="w-36">
          <Input
            type="number"
            min={0}
            step="0.01"
            value={draft.discount}
            onChange={(e) => set({ discount: e.target.value })}
          />
        </Field>
      </div>
      {draft.lines.map((l) => (
        <div key={l.key} className="grid items-end gap-3 sm:grid-cols-[9rem_9rem_1fr_auto]">
          <Field label="Paid by">
            <Select value={l.method} onChange={(e) => edit(l.key, { method: e.target.value as PaymentMethod })}>
              {Object.entries(METHODS).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount (₹)">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={l.amount}
              onChange={(e) => edit(l.key, { amount: e.target.value })}
            />
          </Field>
          {l.method === "cash" ? (
            <span />
          ) : (
            <Field label={l.method === "card" ? "Slip number, never the card number" : "Reference number"}>
              <Input maxLength={100} value={l.reference} onChange={(e) => edit(l.key, { reference: e.target.value })} />
            </Field>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Remove payment"
            onClick={() => set({ lines: draft.lines.filter((x) => x.key !== l.key) })}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(METHODS) as PaymentMethod[]).map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant="outline"
            disabled={due <= 0 || draft.lines.length >= 6}
            onClick={() => add(m)}
          >
            <Plus className="h-4 w-4" /> {METHODS[m]}
          </Button>
        ))}
      </div>
      {upi && shop.data && <UpiCode shop={shop.data} amount={rupees(cents(upi.amount))} note={shop.data.name} />}
      {cash > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Cash handed over (₹)" className="w-44">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={draft.received}
              onChange={(e) => set({ received: e.target.value })}
            />
          </Field>
          {cents(draft.received) > cash && (
            <p className="pb-2 font-medium">Give back {formatInr((cents(draft.received) - cash) / 100)}</p>
          )}
        </div>
      )}
      <p className="text-sm">
        Paid {formatInr(paid / 100)}
        {due > 0 && (
          <strong>
            , due {formatInr(due / 100)}
            {" (needs a customer name)"}
          </strong>
        )}
      </p>
    </section>
  );
}

/** Opens a print window. Text is added as text, so a product or customer name cannot inject code. */
function printBill(sale: DocumentDetail, shop: ShopDetails): boolean {
  const page = window.open("", "_blank", "width=420,height=700");
  if (!page) return false;
  const doc = page.document;
  doc.title = `Bill ${sale.number}`;
  const style = doc.createElement("style");
  style.textContent =
    "@page{margin:6mm}body{font:12px/1.4 sans-serif;max-width:76mm;margin:0 auto}h1{font-size:16px;margin:0}" +
    "p{margin:2px 0}.c{text-align:center}.r{display:flex;justify-content:space-between;gap:8px}.b{font-weight:bold}" +
    "hr{border:0;border-top:1px dashed #000}small{color:#333}";
  doc.head.append(style);
  const add = (tag: string, text: string, name = "") => {
    const element = doc.createElement(tag);
    element.textContent = text;
    element.className = name;
    doc.body.append(element);
  };
  const row = (left: string, right: string, name = "") => {
    const line = doc.createElement("div");
    line.className = `r ${name}`;
    for (const text of [left, right]) {
      const part = doc.createElement("span");
      part.textContent = text;
      line.append(part);
    }
    doc.body.append(line);
  };
  const money = (value: string | number | undefined) => formatInr(Number(value ?? 0));
  add("h1", shop.name, "c");
  if (shop.address) add("p", shop.address, "c");
  if (shop.phone) add("p", shop.phone, "c");
  add("hr", "");
  row(`Bill ${sale.number}`, day(sale.doc_date));
  add("p", sale.party_name ?? "Walk-in customer");
  if (sale.status === "reversed") add("p", "REVERSED", "c b");
  add("hr", "");
  for (const item of sale.items) {
    add("p", item.product_name, "b");
    row(`${qty(item.qty)} ${item.unit} x ${money(item.unit_price)}`, money(item.line_total));
    if (item.batch_no !== "-")
      add("small", `Batch ${item.batch_no}${item.expiry_date ? `, exp ${day(item.expiry_date)}` : ""}`);
  }
  add("hr", "");
  if (Number(sale.discount) > 0) {
    row("Items", money(sale.subtotal));
    row("Discount", `-${money(sale.discount)}`);
  }
  row("Total", money(sale.total), "b");
  for (const p of sale.payments ?? []) row(METHODS[p.method], money(p.amount));
  if (Number(sale.due) > 0) row("Balance due", money(sale.due), "b");
  add("hr", "");
  add("p", "This is not a GST tax invoice.", "c");
  setTimeout(() => page.print(), 200);
  return true;
}

export function BillPayments({ sale, onChanged }: { sale: DocumentDetail; onChanged: () => void }) {
  const { api, can } = useBusiness();
  const shop = useLoad(useCallback(() => api.shop(), [api]));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [key, setKey] = useState(newKey);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const due = Number(sale.due ?? 0);

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await task();
      setAmount("");
      setReference("");
      setKey(newKey());
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`space-y-3 rounded-md border p-3 ${BORDER}`} aria-label="Payments">
      {!sale.payments?.length && <p>No payment recorded.</p>}
      <ul className="space-y-1">
        {sale.payments?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {METHODS[p.method]}{" "}
              <span className={MUTED}>{[day(p.pay_date), p.reference].filter(Boolean).join(", ")}</span>
            </span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              {formatInr(Number(p.amount))}
              {p.can_reverse && sale.status === "posted" && sale.party_name && can("payments.record") && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => api.undoPayment(p.id))}>
                  Undo
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {due > 0 && <p className="font-semibold">Balance due {formatInr(due)}</p>}
      {due > 0 && can("payments.record") && (
        <form
          className="grid items-end gap-2 sm:grid-cols-[8rem_8rem_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() =>
              api.pay({ sale_id: sale.id, method, amount, reference: reference || null, idempotency_key: key }),
            );
          }}
        >
          <Field label="Paid by">
            <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {Object.entries(METHODS).map(([k, name]) => (
                <option key={k} value={k}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount received">
            <Input
              type="number"
              required
              min="0.01"
              max={due}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Reference">
            <Input maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}>
            Collect
          </Button>
        </form>
      )}
      {method === "upi" && Number(amount) > 0 && due > 0 && shop.data && (
        <UpiCode shop={shop.data} amount={rupees(cents(amount))} note={sale.number} />
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {shop.data && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => !printBill(sale, shop.data!) && setError("Allow pop-ups for VKR36, then try again.")}
        >
          <Printer className="h-4 w-4" /> Print bill
        </Button>
      )}
    </section>
  );
}
