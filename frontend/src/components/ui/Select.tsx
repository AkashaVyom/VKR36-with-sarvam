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
        "flex h-10 w-full rounded-md border bg-light-surface-container-lowest px-3 py-1.5 text-base sm:text-sm text-light-on-surface disabled:cursor-not-allowed disabled:opacity-60 dark:bg-dark-surface-container-lowest dark:text-dark-on-surface",
        error ? "border-error" : "border-light-surface-container-high dark:border-[#33415a]",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";
