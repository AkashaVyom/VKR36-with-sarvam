"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { Check, HelpCircle, RotateCw } from "lucide-react";
import { PlanetMark } from "@/components/shared/Vkr36Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

/**
 * Phone scanner page. It holds only the scan link and a device secret, never a VKR36 sign-in.
 * It always calls its own address, because "localhost" on a phone is the phone itself.
 */
const API = "/api/v1/scanner";
const REPEAT_MS = 2500;

interface Scan {
  id: string;
  code: string;
  state: "sending" | "sent" | "unknown" | "failed";
  label: string;
}

class LinkClosed extends Error {}

async function post(path: string, link: string, device: string | null, body?: unknown) {
  const response = await fetch(`${API}/${path}`, {
    method: "POST",
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      "X-Scanner-Link": link,
      ...(device ? { "X-Scanner-Device": device } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const message = json?.error?.message ?? "Could not reach VKR36. Check the internet and try again.";
    if ([401, 404, 409].includes(response.status)) throw new LinkClosed(message);
    throw new Error(message);
  }
  return json.data;
}

function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function remember(link: string, secret?: string): string | null {
  try {
    if (secret) sessionStorage.setItem(`scan:${link}`, secret);
    return sessionStorage.getItem(`scan:${link}`);
  } catch {
    return secret ?? null;
  }
}

export default function ScanPage() {
  const [phase, setPhase] = useState<"ready" | "live" | "closed">("ready");
  const [message, setMessage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scans, setScans] = useState<Scan[]>([]);
  const [typed, setTyped] = useState("");
  const link = useRef("");
  const device = useRef<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);
  const last = useRef({ code: "", at: 0 });
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    link.current = window.location.hash.slice(1);
    if (!link.current) {
      setPhase("closed");
      setMessage("Open this page by scanning the QR code shown on the laptop.");
    }
  }, []);

  const close = useCallback((text: string) => {
    controls.current?.stop();
    setMessage(text);
    setPhase("closed");
  }, []);

  const send = useCallback(
    async (scan: Scan) => {
      const update = (change: Partial<Scan>) =>
        setScans((c) => c.map((s) => (s.id === scan.id ? { ...s, ...change } : s)));
      update({ state: "sending", label: "Sending…" });
      try {
        const r = await post("scan", link.current, device.current, { code: scan.code, client_event_id: scan.id });
        update(
          r.known
            ? { state: "sent", label: r.batch_no ? `${r.name}, batch ${r.batch_no}` : r.name }
            : { state: "unknown", label: "New code. Finish it on the laptop." },
        );
      } catch (e) {
        if (e instanceof LinkClosed) close(e.message);
        else update({ state: "failed", label: "Not sent. Tap to try again." });
      }
    },
    [close],
  );

  const submit = useCallback(
    (raw: string) => {
      const code = raw.trim().slice(0, 200);
      if (!code) return;
      const scan: Scan = { id: uuid(), code, state: "sending", label: "Sending…" };
      setScans((c) => [scan, ...c].slice(0, 30));
      navigator.vibrate?.(60);
      const ctx = audio.current;
      if (ctx) {
        const tone = ctx.createOscillator();
        tone.frequency.value = 1200;
        tone.connect(ctx.destination);
        tone.start();
        tone.stop(ctx.currentTime + 0.08);
      }
      void send(scan);
    },
    [send],
  );

  /** A code held in view counts once. Move it away and back to count another. */
  const seen = useCallback(
    (code: string) => {
      const now = Date.now();
      const repeat = last.current.code === code && now - last.current.at < REPEAT_MS;
      last.current = { code, at: now };
      if (!repeat) submit(code);
    },
    [submit],
  );

  async function start() {
    setMessage(null);
    try {
      audio.current = new AudioContext();
    } catch {
      // No sound: vibration and the list still confirm each scan.
    }
    try {
      device.current = remember(link.current);
      if (!device.current) {
        const { device_secret } = await post("pair", link.current, null);
        device.current = device_secret;
        remember(link.current, device_secret);
      }
      setPhase("live");
    } catch (e) {
      if (e instanceof LinkClosed) close(e.message);
      else setMessage((e as Error).message);
    }
  }

  useEffect(() => {
    if (phase !== "live") return;
    let live = true;
    let lock: { release: () => Promise<void> } | null = null;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("This browser can't use the camera here. The address must start with https://.");
        return;
      }
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import("@zxing/browser"),
          import("@zxing/library"),
        ]);
        const hints = new Map<number, unknown>([
          [
            DecodeHintType.POSSIBLE_FORMATS,
            [
              BarcodeFormat.QR_CODE,
              BarcodeFormat.DATA_MATRIX,
              BarcodeFormat.EAN_13,
              BarcodeFormat.EAN_8,
              BarcodeFormat.UPC_A,
              BarcodeFormat.UPC_E,
              BarcodeFormat.CODE_128,
              BarcodeFormat.CODE_39,
              BarcodeFormat.ITF,
            ],
          ],
          [DecodeHintType.TRY_HARDER, true],
        ]);
        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 150,
          delayBetweenScanSuccess: 300,
        });
        const c = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          video.current!,
          (result) => result && live && seen(result.getText()),
        );
        if (live) controls.current = c;
        else c.stop();
        lock = await navigator.wakeLock?.request("screen").catch(() => null);
      } catch (e) {
        if (!live) return;
        setCameraError(
          (e as Error).name === "NotAllowedError"
            ? "Camera permission is off. Allow it in the browser settings, then reload this page."
            : "The camera could not start. You can type codes below.",
        );
      }
    })();
    return () => {
      live = false;
      controls.current?.stop();
      void lock?.release();
    };
  }, [phase, seen]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4">
      <h1 className="-mx-4 -mt-4 flex h-16 items-center gap-2.5 bg-navy px-4 text-lg font-semibold text-white">
        <PlanetMark className="h-8 w-8" /> VKR36 scanner
      </h1>
      {phase === "ready" && (
        <div className="space-y-4">
          <p>This phone will send scanned codes to the laptop. It can&apos;t see prices, stock or sales.</p>
          {message && (
            <p role="alert" className="text-error">
              {message}
            </p>
          )}
          <Button size="lg" variant="accent" className="w-full" onClick={() => void start()}>
            Start scanning
          </Button>
        </div>
      )}
      {phase === "closed" && (
        <p role="status" className="rounded-lg bg-light-surface-container-low p-4 dark:bg-dark-surface-container">
          {message}
        </p>
      )}
      {phase === "live" && (
        <>
          {cameraError ? (
            <p
              role="alert"
              className="rounded-lg bg-light-error-container p-4 text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
            >
              {cameraError}
            </p>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-x-8 inset-y-12 rounded-lg border-2 border-white/80" />
            </div>
          )}
          <p className="text-sm">
            Hold a code inside the frame. For another of the same item, move away and scan again.
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit(typed);
              setTyped("");
            }}
          >
            <Input
              className="h-11 text-base"
              aria-label="Type a code"
              placeholder="Or type the code"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <Button size="lg" type="submit">
              Send
            </Button>
          </form>
          <ul className="space-y-2" aria-live="polite">
            {scans.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={s.state !== "failed"}
                  onClick={() => void send(s)}
                  className="flex w-full items-center gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3 text-left dark:border-dark-outline-variant"
                >
                  {s.state === "sent" ? (
                    <Check className="h-5 w-5 shrink-0 text-success" />
                  ) : s.state === "unknown" ? (
                    <HelpCircle className="h-5 w-5 shrink-0 text-warning" />
                  ) : (
                    <RotateCw className="h-5 w-5 shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-medium">{s.label}</span>
                    <span className="block truncate font-mono text-xs opacity-70">{s.code}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            onClick={() => {
              void post("disconnect", link.current, device.current).catch(() => undefined);
              close("Scanner disconnected. You can close this page.");
            }}
          >
            Disconnect
          </Button>
        </>
      )}
    </main>
  );
}
