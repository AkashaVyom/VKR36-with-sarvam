import React from "react";
import { cn } from "@/lib/utilities/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={error ? true : undefined}
    className={cn(
      "flex h-10 w-full rounded-md border bg-light-surface-container-lowest px-3 py-1.5 text-base sm:text-sm text-light-on-surface placeholder:text-light-outline disabled:cursor-not-allowed disabled:opacity-60 dark:bg-dark-surface-container-lowest dark:text-dark-on-surface dark:placeholder:text-dark-outline",
      error ? "border-error" : "border-light-surface-container-high dark:border-[#33415a]",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
