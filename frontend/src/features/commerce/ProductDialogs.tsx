"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import type { ImportResult, Product } from "@/lib/api/commerce";
import { Field, Loaded, MUTED, Notice, day, errorText, qty, useBusiness, useLoad } from "./shared";

const TEMPLATE_HEADERS =
  "SKU,Product Name,Local Names,Brand,Category,Unit,Sale Price,Reorder Level,HSN Code,GST %,Barcode,Quantity,Batch No,Expiry Date,Cost Price";

export function ImportDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { api } = useBusiness();
  const [file, setFile] = useState<{ name: string; content: string } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(next: { name: string; content: string }, dryRun: boolean) {
    setBusy(true);
    setError(null);
    try {
      const outcome = await api.importStock(next.name, next.content, dryRun);
      setResult(outcome);
      if (outcome.saved) onSaved();
    } catch (e) {
      setResult(null);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function choose(chosen: File | undefined) {
    setResult(null);
    setError(null);
    setFile(null);
    if (!chosen) return;
    if (chosen.size > 2_000_000) {
      setError("Use a file smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next = { name: chosen.name, content: String(reader.result).split(",")[1] ?? "" };
      setFile(next);
      void run(next, true);
    };
    reader.onerror = () => setError("The file could not be read.");
    reader.readAsDataURL(chosen);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`\uFEFF${TEMPLATE_HEADERS}\r\n`], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "vkr36-stock-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Import stock list"
      description="Excel (.xlsx) or CSV. One row for each batch. Nothing is saved until you confirm."
    >
      <div className="space-y-4 text-sm">
        <Button variant="outline" size="sm" onClick={download}>
          Download template
        </Button>
        <input
          type="file"
          accept=".xlsx,.csv"
          aria-label="Stock list file"
          onChange={(e) => choose(e.target.files?.[0])}
          className="block w-full text-sm"
        />
        {error && <Notice tone="error">{error}</Notice>}
        {busy && <p className={MUTED}>Working…</p>}
        {result && result.error_count === 0 && (
          <Notice tone="success">
            {result.saved ? "Imported" : "Ready to import"}: {result.new_products} new products and{" "}
            {result.stock_entries} stock entries from {result.rows} rows.
          </Notice>
        )}
        {result && result.error_count > 0 && (
          <>
            <Notice tone="error">
              {result.error_count} rows need fixing. Correct them in the file and choose it again.
            </Notice>
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {result.errors.map((e, i) => (
                <li key={i}>
                  <strong>Row {e.row}:</strong> {e.message}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {result?.saved ? "Done" : "Cancel"}
          </Button>
          {file && result && !result.saved && result.error_count === 0 && (
            <Button disabled={busy} onClick={() => void run(file, false)}>
              Import now
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function LabelPrinter({ productId, name, onClose }: { productId: string; name: string; onClose: () => void }) {
  const { api } = useBusiness();
  const detail = useLoad(useCallback(() => api.product(productId), [api, productId]));
  const batches = detail.data?.product.batches.filter((b) => Number(b.qty_on_hand) > 0) ?? [];
  const [batchId, setBatchId] = useState<string>("");
  const [copies, setCopies] = useState("12");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ image: string; code: string } | null>(null);
  const batch = batches.find((b) => b.id === batchId);

  useEffect(() => {
    let live = true;
    setPreview(null);
    api
      .label(productId, batchId || null)
      .then(async ({ code }) => {
        const image = await QRCode.toDataURL(code, { width: 240, margin: 1 });
        if (live) setPreview({ image, code });
      })
      .catch((e: unknown) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [api, productId, batchId]);

  function print() {
    if (!preview) return;
    const page = window.open("", "_blank", "width=800,height=600");
    if (!page) {
      setError("Allow pop-ups for VKR36, then try again.");
      return;
    }
    const doc = page.document;
    doc.title = `Labels - ${name}`;
    const style = doc.createElement("style");
    style.textContent =
      "body{margin:8mm;display:flex;flex-wrap:wrap;gap:4mm;font:9pt sans-serif}" +
      "div{width:42mm;text-align:center;break-inside:avoid}img{width:26mm;height:26mm}p{margin:0}";
    doc.head.append(style);
    const count = Math.min(200, Math.max(1, Math.floor(Number(copies)) || 1));
    for (let i = 0; i < count; i++) {
      const box = doc.createElement("div");
      const img = doc.createElement("img");
      img.src = preview.image;
      box.append(img);
      for (const line of [name, batch && `Batch ${batch.batch_no}`, batch?.expiry_date && `Exp ${day(batch.expiry_date)}`]) {
        if (!line) continue;
        const p = doc.createElement("p");
        p.textContent = line;
        box.append(p);
      }
      doc.body.append(box);
    }
    setTimeout(() => page.print(), 300);
  }

  return (
    <Dialog open onClose={onClose} title={`QR labels: ${name}`} description="Choose a batch to fill in its expiry when scanned.">
      <Loaded state={detail}>
        <div className="space-y-4">
          <Field label="Batch">
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="h-9 w-full rounded-md border border-light-outline-variant bg-transparent px-3 text-sm dark:border-dark-outline-variant"
            >
              <option value="">Product only</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batch_no} (exp {day(b.expiry_date)}, {qty(b.qty_on_hand)} in stock)
                </option>
              ))}
            </select>
          </Field>
          {preview && (
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.image} alt={`QR label for ${name}`} className="mx-auto h-36 w-36" />
              <p className={`mt-1 font-mono text-xs ${MUTED}`}>{preview.code}</p>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex items-end justify-between gap-3">
            <Field label="Copies">
              <Input type="number" min={1} max={200} value={copies} onChange={(e) => setCopies(e.target.value)} />
            </Field>
            <Button disabled={!preview} onClick={print}>
              Print labels
            </Button>
          </div>
        </div>
      </Loaded>
    </Dialog>
  );
}

export function LabelDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  return <LabelPrinter productId={product.id} name={product.name} onClose={onClose} />;
}
