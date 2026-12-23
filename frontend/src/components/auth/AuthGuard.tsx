"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { Skeleton } from "@/components/ui/Skeleton";

export function isSafeRedirectPath(target: string | null): string {
  if (!target || !target.startsWith("/") || target.startsWith("//")) {
    return "/workspaces";
  }
  return target;
}

export function AuthGuard({
  requirePlatformAdmin = false,
  children,
}: {
  requirePlatformAdmin?: boolean;
  children: React.ReactNode;
}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const next = encodeURIComponent(isSafeRedirectPath(pathname));
      router.replace(`/login?next=${next}`);
      return;
    }
    if (status === "authenticated" && user) {
      if (user.status === "pending_verification") {
        router.replace("/verify-email");
        return;
      }
      if (requirePlatformAdmin && !user.platform_roles.includes("platform_super_admin")) {
        router.replace("/access-denied");
      }
    }
  }, [status, user, requirePlatformAdmin, pathname, router]);

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (requirePlatformAdmin && !user?.platform_roles.includes("platform_super_admin")) {
    return null;
  }

  return <>{children}</>;
}

