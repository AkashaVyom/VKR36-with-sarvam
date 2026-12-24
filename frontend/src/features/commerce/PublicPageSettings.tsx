"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ShopDetails } from "@/lib/api/commerce";
import { Field, Loaded, MUTED, Notice, errorText, useBusiness, useLoad } from "./shared";

function Form({ shop }: { shop: ShopDetails }) {
  const { api, code, can } = useBusiness();
  const [form, setForm] = useState({
    upi_id: shop.upi_id,
    public_enabled: shop.public_enabled,
    public_show_price: shop.public_show_price,
    public_chat: shop.public_chat,
    public_daily_messages: shop.public_daily_messages,
  });
  const [live, setLive] = useState(shop.public_enabled);
  const [link, setLink] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const manage = can("business.settings.manage");

  useEffect(() => {
    const url = `${window.location.origin}/shop/${code}`;
    setLink(url);
    void QRCode.toDataURL(url, { width: 320, margin: 2 }).then(setQr);
  }, [code]);

  const box = (key: "public_enabled" | "public_show_price" | "public_chat", label: string) => (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        className="mt-1"
        disabled={!manage}
        checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
      />
      {label}
    </label>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form
        className="max-w-md space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          api
            .saveShop(form)
            .then(() => {
              setLive(form.public_enabled);
              setMessage({ tone: "success", text: form.public_enabled ? "Saved. The page is live." : "Saved. The page is off." });
            })
            .catch((err: unknown) => setMessage({ tone: "error", text: errorText(err) }));
        }}
      >
        <p className="text-sm">
          Anyone with the link can check which products you have, without signing in. They never see quantities, costs or
          your customers.
        </p>
        {box("public_enabled", "Turn on the customer page")}
        {box("public_show_price", "Show prices")}
        {box("public_chat", "Let customers talk to the AI agent and send order requests")}
        <Field label="Most customer messages per day">
          <Input
            type="number"
            min={0}
            max={5000}
            required
            disabled={!manage}
            value={form.public_daily_messages}
            onChange={(e) => setForm({ ...form, public_daily_messages: Number(e.target.value) })}
          />
        </Field>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {manage && <Button type="submit">Save</Button>}
      </form>
      {live && qr && (
        <div className="space-y-3">
          <h2 className="font-semibold">Share this with customers</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code for your customer page" className="h-52 w-52 rounded-md" />
          <a href={link} target="_blank" rel="noreferrer" className="block break-all text-sm underline">
            {link}
          </a>
          <a href={qr} download="shop-page-qr.png" className="inline-block text-sm font-medium underline">
            Download QR to print
          </a>
          <p className={`text-xs ${MUTED}`}>Print it only after VKR36 is online at its final address.</p>
        </div>
      )}
    </div>
  );
}

export function PublicPageSettings() {
  const { api } = useBusiness();
  const shop = useLoad(useCallback(() => api.shop(), [api]));
  return <Loaded state={shop}>{shop.data && <Form shop={shop.data} />}</Loaded>;
}
