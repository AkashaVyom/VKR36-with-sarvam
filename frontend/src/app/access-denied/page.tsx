import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function AccessDeniedPage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-error" />
          <h1 className="text-xl font-bold">403 — Access Denied</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your role or tenant membership does not authorize access to this resource.
          </p>
          <Link href="/workspaces">
            <Button variant="primary" className="w-full">Return to Workspaces</Button>
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}

