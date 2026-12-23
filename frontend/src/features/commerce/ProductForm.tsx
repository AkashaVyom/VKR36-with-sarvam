"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { getIndustryConfig } from "@/config/industries";
import type { Product, ProductDetail } from "@/lib/api/commerce";
import { Field, Notice, errorText, useBusiness } from "./shared";

export function ProductForm({
  product,
  code,
  onClose,
  onSaved,
}: {
  product?: Product;
  code?: string;
  onClose: () => void;
  onSaved: (product: ProductDetail) => void;
}) {
  const { api, industry, can } = useBusiness();
  const extras = getIndustryConfig(industry).customProductFields;
  const tracked = industry !== "retail";
  const [form, setForm] = useState({
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    aliases: product?.aliases ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "",
    unit: product?.unit ?? "Piece",
    hsn_code: product?.hsn_code ?? "",
    gst_rate: product?.gst_rate ?? "",
    sale_price: product?.sale_price ?? "",
    reorder_level: product ? String(Number(product.reorder_level)) : "",
    code: code ?? "",
  });
  const [attributes, setAttributes] = useState<Record<string, string>>(product?.attributes ?? {});
  const [batches, setBatches] = useState(product?.track_batches ?? tracked);
  const [expiry, setExpiry] = useState(product?.track_expiry ?? tracked);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = (key: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
  );

  async function save(isActive = true) {
    setBusy(true);
    setError(null);
    const body = {
      name: form.name,
      aliases: form.aliases,
      brand: form.brand || null,
      category: form.category || null,
      unit: form.unit,
      hsn_code: form.hsn_code || null,
      gst_rate: form.gst_rate || null,
      sale_price: form.sale_price || "0",
      reorder_level: form.reorder_level || "0",
      attributes: Object.fromEntries(Object.entries(attributes).filter(([, v]) => v.trim())),
    };
    try {
      const result = product
        ? await api.updateProduct(product.id, { ...body, is_active: isActive })
        : await api.createProduct({
            ...body,
            sku: form.sku,
            code: form.code || null,
            track_batches: batches,
            track_expiry: batches && expiry,
          });
      onSaved(result.product);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={product ? `Edit ${product.name}` : "Add product"}
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save(product?.is_active ?? true);
        }}
      >
        <Field label="Product name *">{text("name", { required: true, autoFocus: true })}</Field>
        <Field label="Product code (SKU) *">{text("sku", { required: true, disabled: Boolean(product) })}</Field>
        <Field label="Other names (Telugu, Hindi, short names)" className="sm:col-span-2">
          {text("aliases")}
        </Field>
        <Field label="Unit *">{text("unit", { required: true })}</Field>
        <Field label="Sale price (₹ per unit)">
          {text("sale_price", { type: "number", min: 0, step: "0.01", inputMode: "decimal" })}
        </Field>
        <Field label="Alert when stock is at or below">
          {text("reorder_level", { type: "number", min: 0, step: "0.001", inputMode: "decimal" })}
        </Field>
        {!product && <Field label="Barcode on the pack">{text("code")}</Field>}
        <Field label="Brand">{text("brand")}</Field>
        <Field label="Category">{text("category")}</Field>
        <Field label="HSN code">{text("hsn_code")}</Field>
        <Field label="GST %">{text("gst_rate", { type: "number", min: 0, max: 100, step: "0.01" })}</Field>
        {extras.map((f) => (
          <Field key={f.key} label={f.label}>
            <Input
              value={attributes[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => setAttributes({ ...attributes, [f.key]: e.target.value })}
            />
          </Field>
        ))}
        {!product && (
          <div className="flex flex-wrap gap-6 text-sm sm:col-span-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={batches} onChange={(e) => setBatches(e.target.checked)} /> Track batches
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={batches && expiry}
                disabled={!batches}
                onChange={(e) => setExpiry(e.target.checked)}
              />
              Track expiry dates
            </label>
          </div>
        )}
        {error && (
          <div className="sm:col-span-2">
            <Notice tone="error">{error}</Notice>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
          {product && can("products.archive") && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto"
              disabled={busy}
              onClick={() => void save(!product.is_active)}
            >
              {product.is_active ? "Archive" : "Restore"}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save product"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
