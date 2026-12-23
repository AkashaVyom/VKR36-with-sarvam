import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utilities/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary-brand text-white hover:bg-primary-brand/90 dark:bg-dark-accent dark:text-dark-on-accent dark:hover:bg-dark-accent/90",
        accent: "bg-accent-brand text-white hover:bg-accent-brand/90",
        secondary: "bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container dark:bg-dark-surface-container dark:text-dark-on-surface dark:hover:bg-dark-surface-container-high",
        outline: "border border-light-outline-variant bg-transparent text-light-on-surface hover:bg-light-surface-container-low dark:border-dark-outline-variant dark:text-dark-on-surface dark:hover:bg-dark-surface-container",
        ghost: "text-light-on-surface-variant hover:bg-light-surface-container-low dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container",
        danger: "bg-error text-white hover:bg-error/90",
        success: "bg-success text-on-success hover:bg-success/90",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 py-2",
        lg: "h-11 px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";

