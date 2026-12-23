"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Smartphone, Unplug } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import type { ScanEvent } from "@/lib/api/commerce";
import { Field, MUTED, Notice, errorText, useBusiness } from "./shared";

const ADDRESS_KEY = "vkr36-phone-address";

function read(store: "localStorage" | "sessionStorage", key: string): string | null {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}
function write(store: "localStorage" | "sessionStorage", key: string, value: string | null) {
  try {
    if (value === null) window[store].removeItem(key);
    else window[store].setItem(key, value);
  } catch {
    // Storage blocked: the link still works until this page is closed.
  }
}

/** A phone cannot open "localhost", and browsers allow the camera only over HTTPS. */
function secureOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" && !local ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * "Connect phone" button plus the live feed of what the phone scans.
 * Scans sent while no screen was listening are skipped, so they never land in a later bill.
 */
export function PhoneScanner({ onScan }: { onScan: (event: ScanEvent) => void }) {
  const { api, code } = useBusiness();
  const storageKey = `vkr36-scanner-${code}`;
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [status, setStatus] = useState<"off" | "waiting" | "connected">("off");
  const [token, setToken] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handler = useRef(onScan);
  handler.current = onScan;

  const forget = useCallback(() => {
    write("sessionStorage", storageKey, null);
    setSessionId(null);
    setToken(null);
    setStatus("off");
  }, [storageKey]);

  useEffect(() => {
    setAddress(secureOrigin(window.location.origin) ?? read("localStorage", ADDRESS_KEY) ?? "");
    setSessionId(read("sessionStorage", storageKey));
  }, [storageKey]);

  useEffect(() => {
    if (!sessionId) return;
    let live = true;
    let after = 0;
    let caughtUp = false;
    let lastActivity = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await api.scannerEvents(sessionId, after);
        if (!live) return;
        for (const event of result.events) {
          after = event.seq;
          lastActivity = Date.now();
          if (caughtUp) handler.current(event);
        }
        if (!result.events.length) caughtUp = true;
        if (result.status === "closed") {
          forget();
          return;
        }
        setStatus(result.status);
        if (result.status === "connected") setOpen(false);
      } catch (e) {
        if (!live) return;
        if ((e as { status?: number }).status === 404) {
          forget();
          return;
        }
      }
      // Check every second while scanning, and less often once the phone has been quiet for a minute.
      const quiet = Date.now() - lastActivity > 60_000;
      timer = setTimeout(poll, !caughtUp ? 0 : quiet ? 5000 : 1000);
    };
    void poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, sessionId, forget]);

  const origin = secureOrigin(address);
  const link = token && origin ? `${origin}/scan#${token}` : null;
  useEffect(() => {
    let live = true;
    setQr(null);
    if (link) void QRCode.toDataURL(link, { width: 280, margin: 2 }).then((url) => live && setQr(url));
    return () => {
      live = false;
    };
  }, [link]);

  async function start() {
    setOpen(true);
    setError(null);
    setToken(null);
    try {
      const session = await api.startScanner();
      setToken(session.token);
      setSessionId(session.id);
      setStatus("waiting");
      write("sessionStorage", storageKey, session.id);
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function stop() {
    const id = sessionId;
    forget();
    if (id) await api.stopScanner(id).catch(() => undefined);
  }

  return (
    <>
      {status === "connected" ? (
        <span className="inline-flex items-center gap-2 text-sm font-medium" role="status">
          <span className="h-2.5 w-2.5 rounded-full bg-success" /> Phone connected
          <Button size="sm" variant="outline" onClick={stop}>
            <Unplug className="h-4 w-4" /> Disconnect
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="outline" onClick={start}>
          <Smartphone className="h-4 w-4" /> Connect phone
        </Button>
      )}
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          if (status === "waiting") void stop();
        }}
        title="Use your phone as the scanner"
        description="Scan this with the phone camera, open the link, then tap Start scanning."
      >
        <div className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR code that links your phone" data-link={link} className="mx-auto h-64 w-64 rounded-lg" />
          )}
          {!error && token && !origin && (
            <Notice tone="error">
              Your phone can&apos;t open this laptop&apos;s local address. Enter the secure https:// address of VKR36 below.
            </Notice>
          )}
          <Field label="VKR36 address for the phone">
            <Input
              value={address}
              placeholder="https://your-address"
              onChange={(e) => {
                setAddress(e.target.value);
                write("localStorage", ADDRESS_KEY, e.target.value);
              }}
            />
          </Field>
          <p className={`text-xs ${MUTED}`}>
            The code works for one phone and expires in 5 minutes. The phone can only scan: it can&apos;t see prices,
            stock, sales or customers.
          </p>
          <Button variant="outline" size="sm" onClick={start}>
            Make a new code
          </Button>
        </div>
      </Dialog>
    </>
  );
}
