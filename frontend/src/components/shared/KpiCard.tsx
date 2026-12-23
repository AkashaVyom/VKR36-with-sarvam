import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/utilities/cn";

interface KpiCardProps {
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "neutral";
  tone?: "default" | "success" | "warning" | "error";
  icon?: React.ReactNode;
}

export function KpiCard({
  label,
  value,
  delta,
  trend = "neutral",
  tone = "default",
  icon,
}: KpiCardProps) {
  const toneBorder =
    tone === "success"
      ? "border-l-4 border-l-success"
      : tone === "warning"
      ? "border-l-4 border-l-warning"
      : tone === "error"
      ? "border-l-4 border-l-error"
      : "";

  return (
    <Card className={cn("transition-colors", toneBorder)}>
      <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-light-on-surface dark:text-dark-on-surface">
            {value}
          </p>
          {delta && (
            <p
              className={cn(
                "mt-1.5 inline-flex items-center gap-1 text-xs font-medium",
                trend === "up" && "text-success",
                trend === "down" && "text-error",
                trend === "neutral" && "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              )}
            >
              {trend === "up" && <TrendingUp className="h-3.5 w-3.5" />}
              {trend === "down" && <TrendingDown className="h-3.5 w-3.5" />}
              <span>{delta}</span>
            </p>
          )}
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-light-primary-container text-primary-brand dark:bg-dark-primary-container dark:text-dark-primary">
            {icon}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

