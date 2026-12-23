"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Lock } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/providers/AuthProvider";
import { isSafeRedirectPath } from "@/components/auth/AuthGuard";

const loginSchema = z.object({
  email: z.string().email("Enter a valid business email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { reloadSession } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg(null);
    setNeedsVerification(false);
    try {
      await authApi.login({
        email: values.email,
        password: values.password,
        remember_me: Boolean(values.rememberMe),
      });
      await reloadSession();
      const target = isSafeRedirectPath(searchParams.get("next"));
      router.push(target);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        if (err.code === "EMAIL_NOT_VERIFIED") {
          setNeedsVerification(true);
        }
      } else {
        setErrorMsg("Unable to reach authentication service.");
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Lock className="h-5 w-5 text-accent-brand" /> Sign in to VKR36
        </CardTitle>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Access your isolated distributor workspace
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium">
              Work Email
            </label>
            <Input
              id="email"
              type="email"
              placeholder="owner@distributor.in"
              error={errors.email?.message}
              {...register("email")}
            />
            {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-medium">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs text-accent-brand hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="••••••••••••"
              error={errors.password?.message}
              {...register("password")}
            />
            {errors.password && <p className="mt-1 text-xs text-error">{errors.password.message}</p>}
          </div>

          <label className="flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <input type="checkbox" className="rounded border-light-outline-variant" {...register("rememberMe")} />
            <span>Keep session active for 7 days on this device</span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-error/40 bg-light-error-container p-3 text-xs text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <p>{errorMsg}</p>
                {needsVerification && (
                  <Link href="/verify-email" className="inline-block font-semibold underline">
                    Go to Email Verification →
                  </Link>
                )}
              </div>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign In"}
          </Button>
        </form>

        <div className="mt-5 border-t border-light-outline-variant pt-4 text-center text-xs text-light-on-surface-variant dark:border-dark-outline-variant dark:text-dark-on-surface-variant">
          New distributor?{" "}
          <Link href="/register" className="font-medium text-accent-brand hover:underline">
            Register your business
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense fallback={null}>
        <LoginFormInner />
      </Suspense>
    </AuthLayout>
  );
}
