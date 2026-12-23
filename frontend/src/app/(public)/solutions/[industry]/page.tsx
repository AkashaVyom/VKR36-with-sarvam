import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { INDUSTRY_CONFIGS } from "@/config/industries";
import type { IndustryKey } from "@/types";

export default async function IndustrySolutionPage({
  params,
}: {
  params: Promise<{ industry: string }>;
}) {
  const { industry } = await params;
  if (industry !== "agro" && industry !== "aqua" && industry !== "retail") {
    notFound();
  }
  const config = INDUSTRY_CONFIGS[industry as IndustryKey];

  return (
    <PublicLayout>
      <section className="border-b border-light-outline-variant bg-light-surface-container-lowest py-16 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge tone="primary" className="mb-3">{config.name} • {config.shortLabel}</Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            {config.heroTitle}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {config.heroSubtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/onboarding?industry=${config.key}`}>
              <Button variant="accent" size="lg">
                Configure {config.name} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/workspace/ws-agro-guntur/products">
              <Button variant="outline" size="lg">Inspect Product Schema</Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {config.workflowSteps.map((step, i) => (
            <Card key={step.title}>
              <CardHeader>
                <CardTitle className="text-sm text-accent-brand">Step {i + 1}</CardTitle>
                <h3 className="text-base font-semibold">{step.title}</h3>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {step.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-accent-brand" /> Industry-Specific Product & Inventory Fields
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Primary Unit: <strong className="text-light-on-surface dark:text-dark-on-surface">{config.primaryUnitLabel}</strong> •{" "}
                Batch Tracking: <strong className="text-light-on-surface dark:text-dark-on-surface">{config.batchLabel}</strong>
              </p>
              <ul className="space-y-2">
                {config.customProductFields.map((f) => (
                  <li key={f.key} className="rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant">
                    <span className="font-medium">{f.label}</span>
                    <span className="ml-2 text-xs text-light-outline">({f.placeholder})</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Operational Highlights & Compliance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2.5 text-sm">
                {config.dashboardHighlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded-md bg-light-surface-container-low p-3 text-xs text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
                {config.complianceNote}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </PublicLayout>
  );
}

