"use client";

import React from "react";
import Link from "next/link";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";

export function AuthLayout({
  children,
  maxWidth = "max-w-md",
}: {
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <DemoDataBanner />
      <header className="flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 sm:px-8 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <Vkr36Logo href="/" showTagline />
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <ThemeToggle />
          <Link href="/" className="text-xs font-medium text-accent-brand hover:underline">
            Back to Home
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className={`w-full ${maxWidth}`}>{children}</div>
      </main>
    </div>
  );
}

