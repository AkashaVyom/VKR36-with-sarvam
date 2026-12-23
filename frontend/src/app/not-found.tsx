import React from "react";
import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <FileQuestion className="mx-auto h-10 w-10 text-accent-brand" />
          <h1 className="text-xl font-bold">404 — Page Not Found</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The requested VKR36 route does not exist.
          </p>
          <Link href="/">
            <Button variant="primary" className="w-full">Go to Homepage</Button>
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}

