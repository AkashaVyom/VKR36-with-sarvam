"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  Fish,
  Package,
  ReceiptIndianRupee,
  ScanLine,
  Sprout,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { Planet, type SpotId } from "@/components/shared/Planet";
import { buttonClass } from "@/components/ui/Button";
import { useI18n } from "@/providers/I18nProvider";

const FEATURES = [
  { id: "stock", icon: Package },
  { id: "bills", icon: ReceiptIndianRupee },
  { id: "dues", icon: Wallet },
  { id: "buy", icon: Truck },
  { id: "scan", icon: ScanLine },
  { id: "agent", icon: Bot },
] as const satisfies readonly { id: SpotId; icon: typeof Bot }[];
const TRADES = [
  { id: "agro", icon: Sprout },
  { id: "aqua", icon: Fish },
  { id: "retail", icon: Store },
] as const;
const muted = "text-light-on-surface-variant dark:text-dark-on-surface-variant";

export default function HomePage() {
  const { t } = useI18n();
  const names = Object.fromEntries(FEATURES.map((f) => [f.id, t(`spots.${f.id}`)])) as Record<SpotId, string>;

  return (
    <PublicLayout>
      <section className="dark overflow-hidden bg-navy-glow text-slate-100">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:py-20">
          <div>
            <p className="text-sm font-medium text-dark-accent">{t("hero.badge")}</p>
            <h1 className="mt-4 text-[2.6rem] font-semibold leading-[1.08] text-white sm:text-6xl">
              {t("hero.title")} <span className="text-dark-accent">{t("hero.titleEnd")}</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-slate-300">{t("hero.subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className={buttonClass({ size: "lg" })}>
                {t("hero.ctaPrimary")} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className={buttonClass({ size: "lg", variant: "outline" })}>
                {t("hero.ctaSecondary")}
              </a>
            </div>
          </div>
          <Planet names={names} />
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl scroll-mt-16 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <h2 className="text-3xl font-semibold sm:text-4xl">{t("site.featTitle")}</h2>
        <p className={`mt-3 text-base ${muted}`}>{t("site.featText")}</p>
        <div className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ id, icon: Icon }) => (
            <div key={id} id={id} className="scroll-mt-24">
              <span className="grid h-11 w-11 place-items-center rounded-md bg-light-primary-container text-accent-brand dark:bg-dark-primary-container">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-xl font-semibold">{t(`site.${id}T`)}</h3>
              <p className={`mt-2 text-[15px] leading-relaxed ${muted}`}>{t(`site.${id}D`)}</p>
              {id === "agent" && (
                <Link
                  href="/ai-calling"
                  className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-[15px] font-medium text-accent-brand hover:underline"
                >
                  {t("site.agentLink")} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-light-outline-variant bg-light-surface-container-low dark:border-dark-outline-variant dark:bg-dark-surface-container-lowest">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-semibold sm:text-4xl">{t("site.indTitle")}</h2>
          <p className={`mt-3 text-base ${muted}`}>{t("site.indText")}</p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {TRADES.map(({ id, icon: Icon }) => (
              <Link
                key={id}
                href={`/solutions/${id}`}
                className="group flex flex-col rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 transition-shadow hover:border-accent-brand hover:shadow-lift dark:border-dark-outline-variant dark:bg-dark-surface-container-low"
              >
                <Icon className="h-7 w-7 text-accent-brand" />
                <h3 className="mt-4 text-xl font-semibold">{t(`nav.${id}`)}</h3>
                <p className={`mt-2 flex-1 text-[15px] leading-relaxed ${muted}`}>{t(`site.${id}D`)}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-medium text-accent-brand">
                  {t("site.see")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">{t("site.safeTitle")}</h2>
          <ul className="mt-6 space-y-4 text-[17px]">
            {["safe1", "safe2", "safe3"].map((key) => (
              <li key={key} className="flex gap-3">
                <Check className="mt-1 h-5 w-5 shrink-0 text-accent-brand" />
                {t(`site.${key}`)}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">{t("site.faqTitle")}</h2>
          <div className="mt-4 divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {["1", "2", "3"].map((n) => (
              <details key={n} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                  {t(`site.q${n}`)}
                  <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className={`mt-2 text-[15px] leading-relaxed ${muted}`}>{t(`site.a${n}`)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="dark bg-navy-glow text-slate-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-6 lg:px-8">
          <div>
            <h2 className="text-3xl font-semibold text-white">{t("site.endTitle")}</h2>
            <p className="mt-2 text-[17px] text-slate-300">{t("site.endText")}</p>
          </div>
          <Link href="/register" className={buttonClass({ size: "lg" })}>
            {t("hero.ctaPrimary")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
