import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utilities/cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-accent-brand text-white hover:bg-[#1d4fd0]",
        accent: "bg-accent-brand text-white hover:bg-[#1d4fd0]",
        secondary:
          "bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container dark:bg-dark-surface-container dark:text-dark-on-surface dark:hover:bg-dark-surface-container-high",
        outline:
          "border border-light-surface-container-high bg-light-surface-container-lowest text-light-on-surface hover:border-accent-brand hover:text-accent-brand dark:border-[#33415a] dark:bg-transparent dark:text-dark-on-surface dark:hover:border-dark-accent",
        ghost:
          "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container dark:hover:text-dark-on-surface",
        danger: "bg-error text-white hover:bg-[#b91c1c]",
        success: "bg-[#047857] text-white hover:bg-[#065f46]",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonStyle = VariantProps<typeof buttonVariants>;
/** For a link that looks like a button. A button inside a link is invalid HTML and is announced twice. */
export function buttonClass(style: ButtonStyle = {}, className?: string): string {
  return cn(buttonVariants(style), className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyle {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={buttonClass({ variant, size }, className)} {...props} />
  ),
);
Button.displayName = "Button";
