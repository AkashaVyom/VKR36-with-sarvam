"use client";

import React, { useEffect, useState } from "react";
import { ScanLine } from "lucide-react";
import { Input } from "@/components/ui/Input";
import type { Product, ScanMatch } from "@/lib/api/commerce";
import { BORDER, MUTED, errorText, qty, useBusiness } from "./shared";

/** Search by name, or scan/type a barcode and press Enter (USB scanners do this automatically). */
export function ProductPicker({
  onPick,
  onUnknown,
  placeholder = "Search product, or scan a barcode and press Enter",
}: {
  onPick: (match: ScanMatch) => void;
  onUnknown?: (code: string) => void;
  placeholder?: string;
}) {
  const { api } = useBusiness();
  const [text, setText] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const term = text.trim();
    setMessage(null);
    if (term.length < 2) {
      setResults([]);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      api
        .products(term)
        .then((r) => {
          if (!live) return;
          setResults(r.products.slice(0, 8));
          if (!r.products.length) setMessage("No product found.");
        })
        .catch((e: unknown) => live && setMessage(errorText(e)));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, text]);

  function pick(match: ScanMatch) {
    onPick(match);
    setText("");
    setResults([]);
  }

  async function submit() {
    const code = text.trim();
    if (!code) return;
    try {
      pick(await api.lookup(code));
    } catch (e) {
      if ((e as { code?: string }).code !== "CODE_NOT_LINKED") setMessage(errorText(e));
      else if (results.length === 1) pick({ product: results[0]!, batch: null });
      else if (!results.length && onUnknown) {
        onUnknown(code);
        setText("");
      }
    }
  }

  return (
    <div className="relative">
      <ScanLine className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-light-outline" />
      <Input
        className="pl-9"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
      />
      {(results.length > 0 || message) && (
        <div
          className={`absolute z-20 mt-1 w-full overflow-hidden rounded-md border bg-light-surface-container-lowest shadow-lg dark:bg-dark-surface-container ${BORDER}`}
        >
          {message && <p className={`px-3 py-2 text-sm ${MUTED}`}>{message}</p>}
          {results.map((p) => (
            <button
              key={p.id}
              type="button"
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
              onClick={() => pick({ product: p, batch: null })}
            >
              <span>
                {p.name} <span className={`text-xs ${MUTED}`}>{p.sku}</span>
              </span>
              <span className={`shrink-0 text-xs ${MUTED}`}>
                {qty(p.stock)} {p.unit}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
