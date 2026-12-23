import React from "react";
import Link from "next/link";
import { ServerCrash } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function ServiceUnavailablePage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <ServerCrash className="mx-auto h-10 w-10 text-warning" />
          <h1 className="text-xl font-bold">503 — Service Unavailable</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The backend API or tenant database pool is temporarily unavailable.
          </p>
          <Link href="/">
            <Button variant="outline" className="w-full">Back to Home</Button>
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}

