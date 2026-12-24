import React from "react";
import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <FileQuestion className="mx-auto h-10 w-10 text-accent-brand" />
          <h1 className="text-xl font-bold">Page not found</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            This address doesn’t exist. Check the link, or start from the home page.
          </p>
          <Link href="/" className={buttonClass({ variant: "primary" }, "w-full")}>
            Go to the home page
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
