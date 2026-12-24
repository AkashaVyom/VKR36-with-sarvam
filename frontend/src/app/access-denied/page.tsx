import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";

export default function AccessDeniedPage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-error" />
          <h1 className="text-xl font-bold">You can’t open this page</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your role in this business doesn’t allow it. Ask the owner if you need access.
          </p>
          <Link href="/workspaces" className={buttonClass({ variant: "primary" }, "w-full")}>
            Back to my businesses
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
