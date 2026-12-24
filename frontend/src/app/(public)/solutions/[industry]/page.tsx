import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { PageHero } from "@/components/shared/PageHero";
import { buttonClass } from "@/components/ui/Button";
import { INDUSTRY_CONFIGS } from "@/config/industries";
import type { IndustryKey } from "@/types";

const muted = "text-light-on-surface-variant dark:text-dark-on-surface-variant";

export default async function IndustrySolutionPage({ params }: { params: Promise<{ industry: string }> }) {
  const { industry } = await params;
  if (industry !== "agro" && industry !== "aqua" && industry !== "retail") {
    notFound();
  }
  const config = INDUSTRY_CONFIGS[industry as IndustryKey];

  return (
    <PublicLayout>
      <PageHero label={config.name} title={config.heroTitle} text={config.heroSubtitle}>
        <Link href="/register" className={buttonClass({ size: "lg" })}>
          Create your account <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/#features" className={buttonClass({ size: "lg", variant: "outline" })}>
          See everything it does
        </Link>
      </PageHero>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-semibold">How a day works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {config.workflowSteps.map((step, i) => (
            <li key={step.title} className="border-t-2 border-accent-brand pt-4">
              <h3 className="text-xl font-semibold">
                {i + 1}. {step.title}
              </h3>
              <p className={`mt-2 text-[15px] leading-relaxed ${muted}`}>{step.description}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold">What you see</h2>
            <ul className="mt-5 space-y-3 text-base">
              {config.dashboardHighlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-accent-brand" /> {h}
                </li>
              ))}
            </ul>
            <p
              className={`mt-6 rounded-md bg-light-surface-container-low p-4 text-sm dark:bg-dark-surface-container-low ${muted}`}
            >
              {config.complianceNote}
            </p>
          </div>
          <div>
            <h2 className="text-3xl font-semibold">Product details for your trade</h2>
            <dl className="mt-5 divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {config.customProductFields.map((f) => (
                <div key={f.key} className="py-3">
                  <dt className="font-medium">{f.label}</dt>
                  <dd className={`text-sm ${muted}`}>{f.placeholder}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
