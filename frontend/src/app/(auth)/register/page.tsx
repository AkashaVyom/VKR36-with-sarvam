"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Building2, MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { useI18n } from "@/providers/I18nProvider";

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Owner name is required"),
    email: z.string().email("Enter a valid email address"),
    mobileNumber: z.string().max(24).optional(),
    password: z
      .string()
      .min(12, "Passphrase must be at least 12 characters")
      .max(128, "Passphrase must not exceed 128 characters"),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "You must accept the terms & tenant privacy policy" }),
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { locale } = useI18n();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await authApi.register({
        full_name: values.fullName,
        email: values.email,
        mobile_number: values.mobileNumber || undefined,
        password: values.password,
        confirm_password: values.confirmPassword,
        preferred_language: locale,
        accept_terms: values.acceptTerms,
      });
      setSuccessMsg(res.data.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Registration request failed.");
    }
  };

  return (
    <AuthLayout maxWidth="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Building2 className="h-5 w-5 text-accent-brand" /> Register Distributor Identity
          </CardTitle>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Create your verified VKR36 account (tenant workspaces are provisioned after onboarding)
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Owner Full Name</label>
                <Input placeholder="Ramesh Kumar" error={errors.fullName?.message} {...register("fullName")} />
                {errors.fullName && <p className="mt-1 text-xs text-error">{errors.fullName.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Mobile Number (Optional)</label>
                <Input placeholder="+91 98480 00000" {...register("mobileNumber")} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Work Email</label>
              <Input type="email" placeholder="owner@srilakshmiagro.in" error={errors.email?.message} {...register("email")} />
              {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Passphrase (12–128 chars)</label>
                <Input type="password" placeholder="••••••••••••" error={errors.password?.message} {...register("password")} />
                {errors.password && <p className="mt-1 text-xs text-error">{errors.password.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Confirm Passphrase</label>
                <Input type="password" placeholder="••••••••••••" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
                {errors.confirmPassword && <p className="mt-1 text-xs text-error">{errors.confirmPassword.message}</p>}
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <input type="checkbox" className="mt-0.5 rounded border-light-outline-variant" {...register("acceptTerms")} />
              <span>I agree to the VKR36 Terms of Service and isolated tenant data processing policy.</span>
            </label>
            {errors.acceptTerms && <p className="text-xs text-error">{errors.acceptTerms.message}</p>}

            {errorMsg && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-error/40 bg-light-error-container p-3 text-xs text-light-on-error-container">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div role="status" className="flex items-start gap-2 rounded-md border border-success/40 bg-light-success-container p-3 text-xs text-light-on-success-container">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>
          </form>

          <div className="mt-5 flex justify-between border-t border-light-outline-variant pt-4 text-xs dark:border-dark-outline-variant">
            <Link href="/login" className="text-accent-brand hover:underline">Already registered? Sign in</Link>
            <Link href="/verify-email" className="text-accent-brand hover:underline">Verify email token →</Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
