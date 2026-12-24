"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Fish,
  Loader2,
  Sprout,
  Store,
  Users,
} from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utilities/cn";
import { useAuth } from "@/providers/AuthProvider";
import { ApiClientError } from "@/lib/api/client";
import { onboardingApi, type OnboardingDraftItem, type ProvisioningJobStatus } from "@/lib/api/onboarding";

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const STAGES = ["Owner", "Business", "Trade", "Setup", "Creating", "Ready"];

function OnboardingInner() {
  const { user, setWorkspace } = useAuth();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<OnboardingDraftItem | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stage 2: Business Info
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [businessType, setBusinessType] = useState("Proprietorship");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [stateName, setStateName] = useState("Andhra Pradesh");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Stage 3: Industry
  const [industryCode, setIndustryCode] = useState<"AGRO" | "AQUA" | "RETAIL">("AGRO");

  // Stage 4: Configuration
  const [preferredLanguage, setPreferredLanguage] = useState("te");
  const [invoicePrefix, setInvoicePrefix] = useState("INV");
  const [paymentTermsDays, setPaymentTermsDays] = useState(15);
  const [primaryBranch, setPrimaryBranch] = useState("Main Branch");
  const [primaryWarehouse, setPrimaryWarehouse] = useState("Main Warehouse");

  // Stage 5: Provisioning Job
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<ProvisioningJobStatus | null>(null);

  useEffect(() => {
    let active = true;
    async function initDraft() {
      try {
        const res = await onboardingApi.listDrafts();
        // A finished business is left alone, so "Add business" starts a new one.
        const existing =
          res.data.drafts.find((d) => d.status === "in_progress") ||
          res.data.drafts.find((d) => d.status !== "completed");
        if (!active) return;
        if (existing) {
          setDraft(existing);
          const bi = existing.business_info || {};
          setLegalName(String(bi.legal_name || ""));
          setDisplayName(String(bi.display_name || ""));
          setBusinessType(String(bi.business_type || "Proprietorship"));
          setBusinessEmail(String(bi.business_email || user?.email || ""));
          setBusinessPhone(String(bi.business_phone || ""));
          setGstin(String(bi.gstin || ""));
          setAddressLine(String(bi.address_line || ""));
          setStateName(String(bi.state || "Andhra Pradesh"));
          setDistrict(String(bi.district || ""));
          setCity(String(bi.city || ""));
          setPostalCode(String(bi.postal_code || ""));
          if (
            existing.industry_code === "AGRO" ||
            existing.industry_code === "AQUA" ||
            existing.industry_code === "RETAIL"
          ) {
            setIndustryCode(existing.industry_code);
          }
          const bc = existing.business_config || {};
          setPreferredLanguage(String(bc.preferred_language || user?.preferred_language || "te"));
          setInvoicePrefix(String(bc.invoice_prefix || "INV"));
          setPaymentTermsDays(Number(bc.payment_terms_days || 15));
          setPrimaryBranch(String(bc.primary_branch_name || "Main Branch"));
          setPrimaryWarehouse(String(bc.primary_warehouse_name || "Main Warehouse"));
          if (existing.provisioning_job_id) {
            setJobId(existing.provisioning_job_id);
            setStep(existing.status === "completed" ? 5 : 4);
          } else {
            setStep(Math.max(0, Math.min(3, (existing.current_stage || 1) - 1)));
          }
        } else {
          const created = await onboardingApi.createDraft({});
          if (!active) return;
          setDraft(created.data.draft);
          setBusinessEmail(user?.email || "");
        }
      } catch (err) {
        if (active)
          setErrorMsg(err instanceof ApiClientError ? err.message : "Your saved answers could not be loaded.");
      } finally {
        if (active) setLoadingDraft(false);
      }
    }
    void initDraft();
    return () => {
      active = false;
    };
  }, [user?.email, user?.preferred_language]);

  useEffect(() => {
    if (!jobId || step !== 4) return;
    let active = true;
    const poll = async () => {
      try {
        const res = await onboardingApi.getJobStatus(jobId);
        if (!active) return;
        setJobStatus(res.data);
        if (res.data.job.state === "completed" || res.data.job.state === "active") {
          setStep(5);
        }
      } catch (err) {
        if (active) setErrorMsg(err instanceof ApiClientError ? err.message : "The progress could not be loaded.");
      }
    };
    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [jobId, step]);

  const buildPayload = (nextStageNum: number) => ({
    version: draft?.version ?? 1,
    current_stage: nextStageNum,
    business_info: {
      legal_name: legalName.trim(),
      display_name: (displayName || legalName).trim(),
      business_type: businessType.trim(),
      business_email: businessEmail.trim() || user?.email || undefined,
      business_phone: businessPhone.trim() || undefined,
      gstin: gstin.trim() || undefined,
      address_line: addressLine.trim() || undefined,
      state: stateName.trim() || undefined,
      district: district.trim() || undefined,
      city: city.trim() || undefined,
      postal_code: postalCode.trim() || undefined,
    },
    industry_code: industryCode,
    business_config: {
      financial_year_start_month: 4,
      currency: "INR",
      timezone: "Asia/Kolkata",
      preferred_language: preferredLanguage,
      invoice_prefix: invoicePrefix.trim() || "INV",
      payment_terms_days: Number(paymentTermsDays) || 15,
      primary_branch_name: primaryBranch.trim() || "Main Branch",
      primary_warehouse_name: primaryWarehouse.trim() || "Main Warehouse",
    },
  });

  const handleNext = async () => {
    setErrorMsg(null);
    if (step === 0 && !user?.email_verified_at) {
      setErrorMsg("Confirm your email first. Open the link we sent you.");
      return;
    }
    // The same rules as the server, checked while the fields are still on screen.
    const problem =
      step === 1
        ? legalName.trim().length < 2
          ? "Enter the business name."
          : city.trim().length < 2
            ? "Enter the city."
            : gstin.trim() && !GSTIN.test(gstin.trim())
              ? "Check the GSTIN. It has 15 letters and numbers, such as 37AABCU9603R1ZM. You can also leave it empty."
              : businessEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())
                ? "Check the business email, or leave it empty."
                : null
        : null;
    if (problem) {
      setErrorMsg(problem);
      return;
    }
    if (!draft) return;
    setSaving(true);
    try {
      const nextStep = step + 1;
      const res = await onboardingApi.updateDraft(draft.id, buildPayload(nextStep + 1));
      setDraft(res.data.draft);
      setStep(nextStep);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Your answers could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitProvision = async () => {
    if (!draft) return;
    if (!(paymentTermsDays >= 0 && paymentTermsDays <= 180)) {
      setErrorMsg("Days to pay must be between 0 and 180.");
      return;
    }
    if (primaryBranch.trim().length === 1 || primaryWarehouse.trim().length === 1) {
      setErrorMsg("Use at least 2 letters for the branch and godown names.");
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const updated = await onboardingApi.updateDraft(draft.id, buildPayload(4));
      setDraft(updated.data.draft);
      const val = await onboardingApi.validateDraft(draft.id);
      if (!val.data.valid) {
        setErrorMsg(val.data.issues.join(" "));
        setSaving(false);
        return;
      }
      const sub = await onboardingApi.submitDraft(draft.id);
      setDraft(sub.data.draft);
      setJobId(sub.data.job.id);
      setStep(4);
      const statusRes = await onboardingApi.getJobStatus(sub.data.job.id);
      setJobStatus(statusRes.data);
      if (statusRes.data.job.state === "completed" || statusRes.data.job.state === "active") {
        setStep(5);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The business could not be created. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const tenantCode = jobStatus?.job.tenant_code;

  return (
    <AuthLayout wide maxWidth="max-w-3xl">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xl">Add your business</CardTitle>
            <Badge tone="accent">Step {step + 1} of 6</Badge>
          </div>
          <ol className="mt-3 flex gap-1.5" aria-label="Steps">
            {STAGES.map((label, idx) => (
              <li key={label} className="flex-1" aria-current={idx === step ? "step" : undefined}>
                <span
                  className={cn(
                    "block h-1.5 rounded-full",
                    idx <= step ? "bg-accent-brand" : "bg-light-surface-container dark:bg-dark-surface-container-high",
                  )}
                />
                <span
                  className={cn(
                    "mt-1.5 hidden text-[13px] sm:block",
                    idx === step ? "font-semibold" : "text-light-on-surface-variant dark:text-dark-on-surface-variant",
                  )}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </CardHeader>
        <CardContent className="space-y-6">
          {loadingDraft ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <>
              {step === 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Owner</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="f-your-name" className="mb-1.5 block text-[13px] font-medium">
                        Your name
                      </label>
                      <Input id="f-your-name" value={user?.full_name || ""} disabled />
                    </div>
                    <div>
                      <label htmlFor="f-email" className="mb-1.5 block text-[13px] font-medium">
                        Email
                      </label>
                      <Input id="f-email" value={user?.email || ""} disabled />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge tone={user?.email_verified_at ? "success" : "warning"}>
                      {user?.email_verified_at ? "Email confirmed" : "Email not confirmed"}
                    </Badge>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      These come from your account.
                    </span>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">About the business</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="f-business-name" className="mb-1.5 block text-[13px] font-medium">
                        Business name *
                      </label>
                      <Input
                        id="f-business-name"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        placeholder="Sri Venkateswara Agro Agencies"
                      />
                    </div>
                    <div>
                      <label htmlFor="f-short-name-to-show" className="mb-1.5 block text-[13px] font-medium">
                        Short name to show
                      </label>
                      <Input
                        id="f-short-name-to-show"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Venkateswara Agro"
                      />
                    </div>
                    <div>
                      <label htmlFor="f-type-of-business" className="mb-1.5 block text-[13px] font-medium">
                        Type of business
                      </label>
                      <Input
                        id="f-type-of-business"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="f-gstin-we-check-only-the-format"
                        className="mb-1.5 block text-[13px] font-medium"
                      >
                        GSTIN (we check only the format)
                      </label>
                      <Input
                        id="f-gstin-we-check-only-the-format"
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="37AABCU9603R1ZM"
                      />
                    </div>
                    <div>
                      <label htmlFor="f-business-email" className="mb-1.5 block text-[13px] font-medium">
                        Business email
                      </label>
                      <Input
                        id="f-business-email"
                        value={businessEmail}
                        onChange={(e) => setBusinessEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="f-business-phone" className="mb-1.5 block text-[13px] font-medium">
                        Business phone
                      </label>
                      <Input
                        id="f-business-phone"
                        value={businessPhone}
                        onChange={(e) => setBusinessPhone(e.target.value)}
                        placeholder="+91 98480 00000"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="f-address" className="mb-1.5 block text-[13px] font-medium">
                        Address
                      </label>
                      <Input
                        id="f-address"
                        maxLength={300}
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        placeholder="Shop number, street, area"
                      />
                    </div>
                    <div>
                      <label htmlFor="f-city" className="mb-1.5 block text-[13px] font-medium">
                        City *
                      </label>
                      <Input id="f-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Guntur" />
                    </div>
                    <div>
                      <label htmlFor="f-state" className="mb-1.5 block text-[13px] font-medium">
                        State
                      </label>
                      <Input id="f-state" value={stateName} onChange={(e) => setStateName(e.target.value)} />
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Choose your trade</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {[
                      {
                        code: "AGRO" as const,
                        label: "VKR36 Agro",
                        desc: "Pesticides, seeds and fertilizers",
                        icon: Sprout,
                      },
                      {
                        code: "AQUA" as const,
                        label: "VKR36 Aqua",
                        desc: "Aqua feed, probiotics and hatchery supplies",
                        icon: Fish,
                      },
                      {
                        code: "RETAIL" as const,
                        label: "VKR36 Retail",
                        desc: "Kirana and FMCG wholesale",
                        icon: Store,
                      },
                    ].map((ind) => {
                      const Icon = ind.icon;
                      return (
                        <button
                          key={ind.code}
                          type="button"
                          onClick={() => setIndustryCode(ind.code)}
                          className={cn(
                            "flex flex-col items-start rounded-lg border p-4 text-left transition-colors",
                            industryCode === ind.code
                              ? "border-accent-brand bg-accent-brand/5"
                              : "border-light-outline-variant hover:border-accent-brand/50 dark:border-dark-outline-variant",
                          )}
                        >
                          <Icon className="mb-2 h-6 w-6 text-accent-brand" />
                          <span className="text-sm font-semibold">{ind.label}</span>
                          <span className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {ind.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Setup</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="f-language" className="mb-1.5 block text-[13px] font-medium">
                        Language
                      </label>
                      <select
                        id="f-language"
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value)}
                        className="h-10 w-full rounded-md border border-light-surface-container-high bg-light-surface-container-lowest px-3 text-base dark:border-[#33415a] dark:bg-dark-surface-container-lowest sm:text-sm"
                      >
                        <option value="en">English</option>
                        <option value="te">Telugu (తెలుగు)</option>
                        <option value="hi">Hindi (हिन्दी)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="f-bill-number-starts-with" className="mb-1.5 block text-[13px] font-medium">
                        Bill number starts with
                      </label>
                      <Input
                        id="f-bill-number-starts-with"
                        value={invoicePrefix}
                        onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                      />
                    </div>
                    <div>
                      <label htmlFor="f-main-branch-name" className="mb-1.5 block text-[13px] font-medium">
                        Main branch name
                      </label>
                      <Input
                        id="f-main-branch-name"
                        value={primaryBranch}
                        onChange={(e) => setPrimaryBranch(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="f-main-godown-name" className="mb-1.5 block text-[13px] font-medium">
                        Main godown name
                      </label>
                      <Input
                        id="f-main-godown-name"
                        value={primaryWarehouse}
                        onChange={(e) => setPrimaryWarehouse(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="f-days-to-pay" className="mb-1.5 block text-[13px] font-medium">
                        Days to pay
                      </label>
                      <Input
                        id="f-days-to-pay"
                        type="number"
                        min={0}
                        max={180}
                        value={paymentTermsDays}
                        onChange={(e) => setPaymentTermsDays(Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <label htmlFor="f-financial-year-and-currency" className="mb-1.5 block text-[13px] font-medium">
                        Financial year and currency
                      </label>
                      <Input id="f-financial-year-and-currency" value="April–March · ₹· Asia/Kolkata" disabled />
                    </div>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4 py-4">
                  <div className="flex items-center gap-3">
                    <Database className="h-7 w-7 text-accent-brand" />
                    <div>
                      <h3 className="text-lg font-semibold">Creating your business</h3>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        We’re making a separate database for it. This takes about a minute.
                      </p>
                    </div>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-light-surface-container-low dark:bg-dark-surface-container">
                    <div
                      className="h-full bg-accent-brand transition-all duration-300"
                      style={{ width: `${jobStatus?.job.progress_pct ?? 10}%` }}
                    />
                  </div>
                  <div className="space-y-2">
                    {(jobStatus?.events || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded border border-light-outline-variant px-3 py-2 text-xs dark:border-dark-outline-variant"
                      >
                        <span>{ev.message}</span>
                        <Badge tone={ev.status === "failed" ? "error" : "success"}>{ev.stage}</Badge>
                      </div>
                    ))}
                  </div>
                  {jobStatus?.job.state === "failed" && (
                    <div className="flex items-start gap-2 rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-semibold">Setup failed ({jobStatus.job.last_error_code})</p>
                        <p>{jobStatus.job.last_error_message}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4 py-4 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
                  <h3 className="text-lg font-semibold">Your business is ready</h3>
                  <p className="mx-auto max-w-md text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <strong>{jobStatus?.job.business_name || legalName}</strong> (
                    {jobStatus?.job.industry_code || industryCode}) has its own database. Its code is{" "}
                    <code>{tenantCode}</code>.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    {tenantCode && (
                      <>
                        <Link
                          href={`/workspace/${tenantCode}/dashboard`}
                          onClick={() =>
                            setWorkspace({
                              tenant_code: tenantCode,
                              business_name: jobStatus?.job.business_name || legalName,
                              role: "business_owner",
                              permissions: [],
                            })
                          }
                          className={buttonClass()}
                        >
                          Open dashboard <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/workspace/${tenantCode}/employees`}
                          className={buttonClass({ variant: "outline" })}
                        >
                          <Users className="h-4 w-4" /> Invite your team
                        </Link>
                      </>
                    )}
                    <Link href="/workspaces" className={buttonClass({ variant: "ghost" })}>
                      All businesses
                    </Link>
                  </div>
                </div>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
                >
                  {errorMsg}
                </p>
              )}

              {step < 4 && (
                <div className="flex justify-between pt-2">
                  <Button
                    variant="outline"
                    disabled={step === 0 || saving}
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                  >
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  {step < 3 ? (
                    <Button onClick={handleNext} disabled={saving}>
                      {saving ? "Saving…" : "Continue"} <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button onClick={handleSubmitProvision} disabled={saving}>
                      {saving ? "Creating…" : "Create business"} <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}

export default function OnboardingPage() {
  return (
    <AuthGuard>
      <OnboardingInner />
    </AuthGuard>
  );
}
