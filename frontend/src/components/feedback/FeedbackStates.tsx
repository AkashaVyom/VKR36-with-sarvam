"use client";

import React from "react";
import { AlertTriangle, Info, Inbox } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/providers/I18nProvider";
import { isDemoModeEnabled } from "@/lib/api/client";

export function DemoDataBanner() {
  const { t } = useI18n();
  if (!isDemoModeEnabled()) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-warning/40 bg-light-warning-container px-4 py-2 text-xs font-medium text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container"
    >
      <Info className="h-4 w-4 shrink-0" />
      <span>{t("common.demoBanner")}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-light-outline-variant p-10 text-center dark:border-dark-outline-variant">
      <Inbox className="h-10 w-10 text-light-outline dark:text-dark-outline" />
      <h4 className="mt-3 text-base font-semibold text-light-on-surface dark:text-dark-on-surface">{title}</h4>
      <p className="mt-1 max-w-md text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "This could not be loaded",
  description = "The server didn’t answer. Check the internet and try again.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-error/40 bg-light-error-container/50 p-8 text-center dark:bg-dark-error-container/30">
      <AlertTriangle className="h-9 w-9 text-error" />
      <h4 className="mt-3 text-base font-semibold text-light-on-surface dark:text-dark-on-surface">{title}</h4>
      <p className="mt-1 max-w-md text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {description}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
