import React from "react";
import { cn } from "@/lib/utilities/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-md border bg-light-surface-container-lowest px-3 py-1.5 text-sm text-light-on-surface placeholder:text-light-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:placeholder:text-dark-outline",
        error
          ? "border-error focus-visible:ring-error"
          : "border-light-outline-variant dark:border-dark-outline-variant",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

