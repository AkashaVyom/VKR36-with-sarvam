import React from "react";
import { cn } from "@/lib/utilities/cn";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-md border bg-light-surface-container-lowest px-3 py-1.5 text-sm text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dark-surface-container-low dark:text-dark-on-surface",
        error
          ? "border-error focus-visible:ring-error"
          : "border-light-outline-variant dark:border-dark-outline-variant",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";

