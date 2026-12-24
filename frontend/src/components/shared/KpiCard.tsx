import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utilities/cn";

interface KpiCardProps {
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "neutral";
  tone?: "default" | "success" | "warning" | "error";
  icon?: React.ReactNode;
}

const ICON_TONE = {
  default: "bg-light-primary-container text-accent-brand dark:bg-dark-primary-container",
  success: "bg-light-success-container text-success dark:bg-dark-success-container",
  warning: "bg-light-warning-container text-warning dark:bg-dark-warning-container",
  error: "bg-light-error-container text-error dark:bg-dark-error-container",
};

export function KpiCard({ label, value, delta, trend = "neutral", tone = "default", icon }: KpiCardProps) {
  return (
    <Card className="flex items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</p>
        <p className="mt-1 break-words font-display text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums">
          {value}
        </p>
        {delta && (
          <p
            className={cn(
              "mt-1 inline-flex items-center gap-1 text-[13px]",
              trend === "up" && "text-success",
              trend === "down" && "text-error",
              trend === "neutral" && "text-light-on-surface-variant dark:text-dark-on-surface-variant",
            )}
          >
            {trend === "up" && <TrendingUp className="h-3.5 w-3.5" />}
            {trend === "down" && <TrendingDown className="h-3.5 w-3.5" />}
            {delta}
          </p>
        )}
      </div>
      {icon && (
        <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-md", ICON_TONE[tone])}>{icon}</div>
      )}
    </Card>
  );
}
