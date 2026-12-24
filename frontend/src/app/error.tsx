"use client";

import React, { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

/** Shown when a page crashes, for example in a tab left open while a new version was published. */
export default function ErrorPage({ error }: { error: Error }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <AuthLayout>
      <Card>
        <CardContent className="space-y-4 text-center">
          <RotateCw className="mx-auto h-10 w-10 text-accent-brand" />
          <h1 className="text-xl font-semibold">This page stopped working</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Reload it to continue. Bills and stock you already saved are safe.
          </p>
          <Button className="w-full" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
