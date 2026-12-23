import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utilities/cn";

interface Vkr36LogoProps {
  href?: string;
  showTagline?: boolean;
  className?: string;
  inverted?: boolean;
}

export function Vkr36Logo({ href = "/", showTagline = false, className, inverted = false }: Vkr36LogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-brand text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M5 7L12 19L19 7"
            stroke="#618BFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="7" r="2" fill="#10B981" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-lg font-bold tracking-tight",
            inverted ? "text-white" : "text-primary-brand dark:text-dark-on-surface"
          )}
        >
          VKR<span className="text-accent-brand dark:text-dark-accent">36</span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-0.5 text-[10px] font-medium tracking-wide",
              inverted ? "text-slate-300" : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
            )}
          >
            by AkashaVyom Labs
          </span>
        )}
      </span>
    </span>
  );

  if (!href) return content;
  return <Link href={href}>{content}</Link>;
}

