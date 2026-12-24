import React from "react";
import Link from "next/link";
import { ServerCrash } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";

export default function ServiceUnavailablePage() {
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <ServerCrash className="mx-auto h-10 w-10 text-warning" />
          <h1 className="text-xl font-bold">VKR36 is not reachable</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The server isn’t answering right now. Wait a minute, then try again.
          </p>
          <Link href="/" className={buttonClass({ variant: "outline" }, "w-full")}>
            Go to the home page
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
