"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await authApi.resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setMessage(res.data.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set New Passphrase</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Reset token"
            required
          />
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New passphrase (min 12 chars)"
            required
          />
          <Input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new passphrase"
            required
          />
          <Button type="submit" className="w-full" disabled={loading || !token.trim()}>
            {loading ? "Updating..." : "Update Password"}
          </Button>
        </form>
        {message && (
          <p role="status" className="rounded border border-success/40 bg-light-success-container p-3 text-xs text-light-on-success-container">
            {message}
          </p>
        )}
        {errorMsg && (
          <p role="alert" className="rounded border border-error/40 bg-light-error-container p-3 text-xs text-light-on-error-container">
            {errorMsg}
          </p>
        )}
        <Link href="/login" className="block text-center text-xs text-accent-brand hover:underline">
          Return to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense fallback={null}>
        <ResetPasswordInner />
      </Suspense>
    </AuthLayout>
  );
}
