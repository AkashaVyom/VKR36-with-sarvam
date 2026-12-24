"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MailCheck, AlertCircle } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [resendEmail, setResendEmail] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await authApi.verifyEmail(token.trim());
      setStatusMsg(res.data.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "That code didn’t work. Ask for a new email.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!resendEmail.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await authApi.resendVerification(resendEmail.trim());
      setStatusMsg(res.data.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The email could not be sent. Please try again.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MailCheck className="h-5 w-5 text-accent-brand" /> Confirm your email
        </CardTitle>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Open the link in the email we sent you, or paste its code here.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleVerify} className="space-y-3">
          <div>
            <label htmlFor="f-code-from-the-email" className="mb-1.5 block text-[13px] font-medium">
              Code from the email
            </label>
            <Input
              id="f-code-from-the-email"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste the code"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting || !token.trim()}>
            {submitting ? "Checking…" : "Confirm email"}
          </Button>
        </form>

        <div className="border-t border-light-outline-variant pt-4 dark:border-dark-outline-variant">
          <p className="mb-2 text-xs font-medium">Didn’t get the email? Send it again.</p>
          <div className="flex gap-2">
            <Input
              type="email"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="owner@distributor.in"
            />
            <Button type="button" variant="outline" onClick={handleResend}>
              Resend
            </Button>
          </div>
        </div>

        {statusMsg && (
          <div
            role="status"
            className="rounded-md bg-light-success-container p-3 text-sm text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container"
          >
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <Link href="/login" className="block text-center text-xs text-accent-brand hover:underline">
          Go to sign in
        </Link>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthLayout>
      <Suspense fallback={null}>
        <VerifyEmailInner />
      </Suspense>
    </AuthLayout>
  );
}
