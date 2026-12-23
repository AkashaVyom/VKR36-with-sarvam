"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Bot, Database, PhoneCall, ShieldCheck, Sprout, Fish, Store, CheckCircle2 } from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useI18n } from "@/providers/I18nProvider";

export default function HomePage() {
  const { t } = useI18n();

  const industries = [
    {
      key: "agro",
      title: "VKR36 Agro",
      subtitle: "Pesticides, Seeds & Fertilizers",
      desc: "FEFO batch & expiry control, CIB&RC compliance, seasonal dealer credit, and Telugu/Hindi voice ordering.",
      icon: Sprout,
      href: "/solutions/agro",
    },
    {
      key: "aqua",
      title: "VKR36 Aqua",
      subtitle: "Aquaculture Feed & Probiotics",
      desc: "Pond-cycle credit tracking, 25 kg feed lot dispatch, probiotic shelf-life alerts, and coastal dealer calling.",
      icon: Fish,
      href: "/solutions/aqua",
    },
    {
      key: "retail",
      title: "VKR36 Retail",
      subtitle: "Kirana & FMCG Wholesale",
      desc: "Rapid fuzzy SKU matching, trade schemes, MRP/margin billing, and beat-route collection tracking.",
      icon: Store,
      href: "/solutions/retail",
    },
  ];

  const faqs = [
    {
      q: "How does VKR36 isolate tenant data?",
      a: "Every registered distributor gets a dedicated PostgreSQL database and isolated ChromaDB namespace. No tenant can ever read or infer another tenant's records.",
    },
    {
      q: "Can AI agents modify invoices or credit limits automatically?",
      a: "No. Sensitive transactions—such as credit limit overrides, bulk order confirmations, ledger adjustments, and bulk outbound calls—require explicit human-in-the-loop (HITL) approval.",
    },
    {
      q: "Which languages does the Sarvam AI Calling Agent support?",
      a: "Inbound and outbound distributor workflows support English, Telugu, and Hindi for order capture and payment reminders.",
    },
  ];

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-light-outline-variant bg-light-surface-container-lowest py-16 sm:py-24 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <Badge tone="accent" className="mb-4">{t("hero.badge")}</Badge>
            <h1 className="text-3xl font-bold tracking-tight text-primary-brand sm:text-5xl dark:text-dark-on-surface">
              {t("hero.title")}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-light-on-surface-variant sm:text-lg dark:text-dark-on-surface-variant">
              {t("hero.subtitle")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/onboarding">
                <Button size="lg" variant="accent">
                  {t("hero.ctaPrimary")}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/ai-calling">
                <Button size="lg" variant="outline">
                  <PhoneCall className="h-4 w-4" />
                  {t("hero.ctaSecondary")}
                </Button>
              </Link>
              <Link href="/workspace/ws-agro-guntur/dashboard">
                <Button size="lg" variant="secondary">Preview Workspace UI</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Industry Solutions */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h2 className="text-2xl font-semibold text-light-on-surface dark:text-dark-on-surface">
            Industry-Configured Distribution Solutions
          </h2>
          <p className="mt-2 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            One unified platform tailored to Agro, Aqua, and Kirana/FMCG workflows.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {industries.map((ind) => {
            const Icon = ind.icon;
            return (
              <Card key={ind.key} className="flex flex-col justify-between">
                <CardContent className="space-y-4 p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-light-primary-container text-primary-brand dark:bg-dark-primary-container dark:text-dark-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{ind.title}</h3>
                    <p className="text-xs font-medium text-accent-brand dark:text-dark-accent">{ind.subtitle}</p>
                    <p className="mt-2 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ind.desc}
                    </p>
                  </div>
                  <Link href={ind.href} className="inline-flex items-center gap-1 text-sm font-medium text-accent-brand hover:underline dark:text-dark-accent">
                    Explore {ind.title} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* AI Calling & Security */}
      <section className="border-y border-light-outline-variant bg-light-surface-container-low/60 py-16 dark:border-dark-outline-variant dark:bg-dark-surface-container-low/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
          <Card>
            <CardContent className="space-y-3 p-6">
              <Bot className="h-6 w-6 text-accent-brand" />
              <h3 className="text-base font-semibold">LangGraph + FastMCP Copilot</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Agents never run raw SQL. Every query and draft action runs through vetted FastMCP tools with HITL approval gates.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3 p-6">
              <PhoneCall className="h-6 w-6 text-accent-brand" />
              <h3 className="text-base font-semibold">Sarvam Voice Calling Centre</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Inbound order desk and outbound payment reminders in English, Telugu, and Hindi with full transcript audit trails.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3 p-6">
              <Database className="h-6 w-6 text-success" />
              <h3 className="text-base font-semibold">Database-Per-Tenant Isolation</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Central master DB for identity & routing, paired with a dedicated PostgreSQL database for every business tenant.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Security & FAQ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-success">
              <ShieldCheck className="h-5 w-5" /> Enterprise Governance
            </div>
            <h2 className="mt-2 text-2xl font-semibold">Security Built for Distribution Finance</h2>
            <ul className="mt-5 space-y-3 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>JWT authentication & server-enforced Role-Based Access Control (RBAC).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>Zero unrestricted LLM database access; deterministic validation before commit.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>Full audit logs for every invoice, ledger adjustment, and AI tool invocation.</span>
              </li>
            </ul>
          </div>
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Frequently Asked Questions</h3>
            {faqs.map((item) => (
              <Card key={item.q}>
                <CardContent className="p-4">
                  <h4 className="text-sm font-semibold">{item.q}</h4>
                  <p className="mt-1.5 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.a}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

