"use client";

import React, { useEffect, useMemo, useState } from "react";
import { MessageCircle, Phone, Search } from "lucide-react";
import { PlanetMark } from "@/components/shared/Vkr36Logo";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AgentTalk, LANGUAGE_NAMES, type TalkApi, type TalkWords } from "@/features/commerce/AgentTalk";
import type { AgentLanguage, AgentReply } from "@/lib/api/agent";
import { cn, formatInr } from "@/lib/utilities/cn";

interface Shop {
  name: string;
  phone: string | null;
  address: string | null;
  language: AgentLanguage;
  chat: boolean;
  voice: boolean;
}
interface Item {
  id: string;
  name: string;
  brand: string | null;
  unit: string;
  available: boolean;
  price: string | null;
}

const WORDS: Record<
  AgentLanguage,
  TalkWords &
    Record<
      "search" | "yes" | "no" | "per" | "none" | "more" | "call" | "ask" | "notice" | "missing" | "loading",
      string
    >
> = {
  en: {
    search: "Search a product",
    yes: "Available",
    no: "Not available now",
    per: "per",
    none: "No product found. Try a shorter name.",
    more: "Show more",
    call: "Call the shop",
    ask: "Ask the assistant",
    notice:
      "This is an automated assistant, and stock can change. What you say or type is processed by Google Gemini or Sarvam AI and saved for the shop. Don't share private details such as bank or card numbers.",
    missing: "This shop page is not available.",
    loading: "Loading…",
    intro: "Ask about stock and prices, or send an order request. You can speak or type.",
    start: "Start",
    speak: "Speak",
    stop: "Stop and send",
    type: "Or type here",
    working: "Please wait…",
    readAloud: "Read replies aloud",
    again: "Start again",
  },
  te: {
    search: "ఉత్పత్తి పేరు వెతకండి",
    yes: "అందుబాటులో ఉంది",
    no: "ప్రస్తుతం లేదు",
    per: "ఒక",
    none: "ఉత్పత్తి దొరకలేదు. చిన్న పేరుతో ప్రయత్నించండి.",
    more: "మరిన్ని చూపించు",
    call: "షాపుకు ఫోన్ చేయండి",
    ask: "అసిస్టెంట్‌ను అడగండి",
    notice:
      "ఇది ఆటోమేటిక్ అసిస్టెంట్, స్టాక్ మారవచ్చు. మీరు చెప్పేది లేదా టైప్ చేసేది Google Gemini లేదా Sarvam AI ద్వారా ప్రాసెస్ అవుతుంది, షాపు కోసం సేవ్ అవుతుంది. బ్యాంక్ లేదా కార్డ్ నంబర్ల వంటి వ్యక్తిగత వివరాలు చెప్పకండి.",
    missing: "ఈ షాపు పేజీ అందుబాటులో లేదు.",
    loading: "లోడ్ అవుతోంది…",
    intro: "స్టాక్, ధరలు అడగండి, లేదా ఆర్డర్ అభ్యర్థన పంపండి. మాట్లాడవచ్చు లేదా టైప్ చేయవచ్చు.",
    start: "ప్రారంభించండి",
    speak: "మాట్లాడండి",
    stop: "ఆపి పంపండి",
    type: "లేదా ఇక్కడ టైప్ చేయండి",
    working: "దయచేసి వేచి ఉండండి…",
    readAloud: "సమాధానాలు చదివి వినిపించు",
    again: "మళ్ళీ ప్రారంభించండి",
  },
  hi: {
    search: "उत्पाद खोजें",
    yes: "उपलब्ध है",
    no: "अभी उपलब्ध नहीं",
    per: "प्रति",
    none: "उत्पाद नहीं मिला। छोटा नाम लिखकर देखें।",
    more: "और दिखाएँ",
    call: "दुकान पर फ़ोन करें",
    ask: "असिस्टेंट से पूछें",
    notice:
      "यह ऑटोमेटिक असिस्टेंट है, और स्टॉक बदल सकता है। आप जो बोलते या लिखते हैं, वह Google Gemini या Sarvam AI से प्रोसेस होता है और दुकान के लिए सेव होता है। बैंक या कार्ड नंबर जैसी निजी जानकारी न दें।",
    missing: "यह दुकान पेज उपलब्ध नहीं है।",
    loading: "लोड हो रहा है…",
    intro: "स्टॉक और कीमत पूछें, या ऑर्डर का अनुरोध भेजें। बोल सकते हैं या लिख सकते हैं।",
    start: "शुरू करें",
    speak: "बोलें",
    stop: "रोकें और भेजें",
    type: "या यहाँ लिखें",
    working: "कृपया रुकें…",
    readAloud: "जवाब बोलकर सुनाएँ",
    again: "फिर से शुरू करें",
  },
};

/** Calls the page's own address without cookies: a visitor has no VKR36 sign-in. */
async function call<T>(code: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/v1/public/shops/${encodeURIComponent(code)}${path}`, {
    method: body ? "POST" : "GET",
    credentials: "omit",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json) {
    throw Object.assign(new Error(json?.error?.message ?? "Could not connect. Please try again."), {
      status: response.status,
    });
  }
  return json.data;
}

export function ShopPage({ code }: { code: string }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [language, setLanguage] = useState<AgentLanguage>("en");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ items: Item[]; total: number } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const t = WORDS[language];

  useEffect(() => {
    let live = true;
    call<Shop>(code, "")
      .then((s) => {
        if (!live) return;
        setShop(s);
        setLanguage(s.language);
      })
      .catch((e: Error & { status?: number }) => live && setProblem(e.status === 404 ? "missing" : e.message));
    return () => {
      live = false;
    };
  }, [code]);

  const ready = shop !== null;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const timer = setTimeout(() => {
      call<{ products: Item[]; total: number }>(code, `/products?q=${encodeURIComponent(query.trim())}`)
        .then((r) => {
          if (!live) return;
          setFound({ items: r.products, total: r.total });
          setSearchError(null);
        })
        .catch((e: Error) => live && setSearchError(e.message));
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [code, query, ready]);

  async function more() {
    if (!found) return;
    try {
      const path = `/products?q=${encodeURIComponent(query.trim())}&offset=${found.items.length}`;
      const r = await call<{ products: Item[]; total: number }>(code, path);
      setFound({ items: [...found.items, ...r.products], total: r.total });
    } catch (e) {
      setSearchError((e as Error).message);
    }
  }

  const api = useMemo<TalkApi>(
    () => ({
      start: (lang) => call(code, "/chat", { language: lang }),
      text: (id, text, speak) => call<AgentReply>(code, `/chat/${id}/text`, { text, speak }),
      voice: (id, audio, mime) => call<AgentReply>(code, `/chat/${id}/voice`, { audio_base64: audio, mime }),
    }),
    [code],
  );

  if (!shop) {
    return (
      <main className="grid min-h-screen place-items-center p-6 text-center" lang={language}>
        <div>
          <PlanetMark className="mx-auto h-16 w-16" />
          <p role="status" className="mt-5 text-lg">
            {problem === "missing" ? t.missing : (problem ?? t.loading)}
          </p>
        </div>
      </main>
    );
  }

  return (
    <div lang={language} className="min-h-screen">
      <header className="dark bg-navy-glow text-slate-100">
        <div className="mx-auto max-w-3xl px-4 pb-8 pt-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-end gap-1" role="group" aria-label="Language">
            {(Object.keys(LANGUAGE_NAMES) as AgentLanguage[]).map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={language === l}
                onClick={() => setLanguage(l)}
                className={cn(
                  "min-h-11 rounded-full px-4 text-sm font-medium",
                  language === l ? "bg-accent-brand text-white" : "text-slate-300 hover:text-white",
                )}
              >
                {LANGUAGE_NAMES[l]}
              </button>
            ))}
          </div>
          <h1 className="mt-6 text-3xl font-semibold leading-tight text-white sm:text-4xl">{shop.name}</h1>
          {shop.address && <p className="mt-2 text-[15px] text-slate-300">{shop.address}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {shop.chat && !asking && (
              <Button size="lg" variant="accent" onClick={() => setAsking(true)}>
                <MessageCircle className="h-5 w-5" /> {t.ask}
              </Button>
            )}
            {shop.phone && (
              <a
                href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`}
                className={buttonClass({ size: "lg", variant: "outline" })}
              >
                <Phone className="h-5 w-5" /> {t.call}
              </a>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {asking && (
          <section className="space-y-2" aria-label={t.ask}>
            <AgentTalk
              key={language}
              api={api}
              voiceReady={shop.voice}
              firstLanguage={language}
              fixedLanguage
              words={t}
            />
            <p className="text-xs opacity-80">{t.notice}</p>
          </section>
        )}

        <section className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 opacity-60" />
            <Input
              type="search"
              className="h-12 pl-10 text-base"
              aria-label={t.search}
              placeholder={t.search}
              maxLength={100}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {searchError && <p role="alert">{searchError}</p>}
          {!found && !searchError && <p>{t.loading}</p>}
          {found && found.items.length === 0 && <p>{t.none}</p>}
          <ul className="divide-y divide-light-outline-variant overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest empty:hidden dark:divide-dark-outline-variant dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
            {found?.items.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <p className="font-medium">{p.name}</p>
                  {p.brand && <p className="text-sm opacity-80">{p.brand}</p>}
                  {p.price && (
                    <p className="text-sm">
                      {formatInr(Number(p.price))} {t.per} {p.unit}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-[13px] font-medium",
                    p.available
                      ? "bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container"
                      : "bg-light-surface-container-high dark:bg-dark-surface-container-high",
                  )}
                >
                  {p.available ? t.yes : t.no}
                </span>
              </li>
            ))}
          </ul>
          {found && found.items.length < found.total && (
            <Button variant="outline" onClick={() => void more()}>
              {t.more}
            </Button>
          )}
        </section>
      </main>
      <footer className="flex items-center justify-center gap-2 px-4 pb-8 pt-4 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <PlanetMark className="h-5 w-5" /> VKR36 by AkashaVyom Labs
      </footer>
    </div>
  );
}
