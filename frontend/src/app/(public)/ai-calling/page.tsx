import React from "react";
import Link from "next/link";
import { PhoneCall, ShieldCheck, Languages, Clock, ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { AudioWaveformPlaceholder, WorkflowDiagram } from "@/components/shared/DomainWidgets";

export default function AiCallingPublicPage() {
  return (
    <PublicLayout>
      <section className="border-b border-light-outline-variant bg-light-surface-container-lowest py-16 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge tone="accent" className="mb-3">Powered by Sarvam Voice Agents APIs</Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Multilingual AI Calling Agent for Distribution Orders & Collections
          </h1>
          <p className="mt-4 max-w-2xl text-base text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Handle inbound retailer orders and scheduled outbound payment reminders in English, Telugu, and Hindi—with human-in-the-loop approval before any ledger or bulk call action executes.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/workspace/ws-agro-guntur/calling">
              <Button variant="accent" size="lg">
                Open Calling Centre UI <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="outline" size="lg">Create Business Account</Button>
            </Link>
          </div>
          <div className="mt-8 max-w-xl">
            <AudioWaveformPlaceholder label="Sample Telugu Order Intake Stream (UI Preview — No live call initiated)" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
        <Card>
          <CardHeader>
            <CardTitle>Inbound & Outbound Calling Workflow</CardTitle>
          </CardHeader>
          <CardContent>
            <WorkflowDiagram
              steps={[
                { id: "1", label: "1. Sarvam Voice Intake (EN/TE/HI)", status: "done" },
                { id: "2", label: "2. RapidFuzz + ChromaDB SKU Match", status: "active" },
                { id: "3", label: "3. Credit & Stock Check via FastMCP", status: "pending" },
                { id: "4", label: "4. HITL Owner Approval", status: "pending" },
              ]}
            />
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardContent className="space-y-2 p-6">
              <Languages className="h-5 w-5 text-accent-brand" />
              <h3 className="font-semibold">Supported Languages</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                English, Telugu (తెలుగు), and Hindi (हिन्दी) with regional agricultural and Kirana vocabulary.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-2 p-6">
              <Clock className="h-5 w-5 text-accent-brand" />
              <h3 className="font-semibold">24/7 Order & Status Desk</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Captures structured draft orders after hours and summarizes transcripts for morning dispatch review.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-2 p-6">
              <ShieldCheck className="h-5 w-5 text-success" />
              <h3 className="font-semibold">Budget & Governance</h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Strict per-tenant minute caps, DND compliance, and mandatory human approval for bulk outbound campaigns.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 text-xs text-light-on-surface-variant dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
          <PhoneCall className="mr-1.5 inline h-3.5 w-3.5 text-accent-brand" />
          Note: Sarvam Voice Agents APIs integrate directly with the VKR36 FastAPI backend in Phase 04. No live telephone calls are placed during Phase 01 frontend preview.
        </div>
      </section>
    </PublicLayout>
  );
}

