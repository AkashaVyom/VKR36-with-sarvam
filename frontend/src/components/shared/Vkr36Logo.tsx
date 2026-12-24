import React, { useId } from "react";
import Link from "next/link";
import { cn } from "@/lib/utilities/cn";

/** The AkashaVyom Labs planet with a V. The same drawing is in public/logos/vkr36-logo.svg. */
export function PlanetMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" className={cn("h-9 w-9 shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}d`} x1="18" y1="18" x2="80" y2="92" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3f97ff" />
          <stop offset="1" stopColor="#2445e6" />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="28" y1="74" x2="72" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4cc3ff" />
          <stop offset="1" stopColor="#d6fbff" />
        </linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <path fill="#fff" d="M0 0H100V100H0z" />
          <circle cx="84" cy="17" r="15" />
          <path
            fill="none"
            stroke="#000"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M29 37L49 74L69 37"
          />
        </mask>
      </defs>
      <circle cx="49" cy="52" r="43" fill={`url(#${id}d)`} mask={`url(#${id}m)`} />
      <path
        fill="none"
        stroke={`url(#${id}i)`}
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M29 37L49 74L69 37"
      />
      <circle cx="84" cy="17" r="9" fill="#a6f1ff" />
    </svg>
  );
}

export function Vkr36Logo({
  href = "/",
  showTagline = false,
  className,
}: {
  href?: string;
  showTagline?: boolean;
  className?: string;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <PlanetMark />
      <span className="flex flex-col whitespace-nowrap leading-none">
        <span className="font-display text-xl font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface">
          VKR<span className="text-accent-brand">36</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
            by AkashaVyom Labs
          </span>
        )}
      </span>
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} className="rounded-md">
      {content}
    </Link>
  );
}
