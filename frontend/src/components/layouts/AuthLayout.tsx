"use client";

import React from "react";
import { Check } from "lucide-react";
import { Planet } from "@/components/shared/Planet";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";
import { useI18n } from "@/providers/I18nProvider";
import { cn } from "@/lib/utilities/cn";

/** Sign-in and message pages. `wide` is for lists and long forms, without the picture beside them. */
export function AuthLayout({
  children,
  maxWidth = "max-w-md",
  wide = false,
}: {
  children: React.ReactNode;
  maxWidth?: string;
  wide?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      <DemoDataBanner />
      <header className="dark border-b border-navy-line bg-navy">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-8">
          <Vkr36Logo href="/" />
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        {!wide && (
          <aside className="dark hidden w-[46%] max-w-2xl flex-col justify-center gap-8 overflow-hidden bg-navy-glow px-12 py-10 text-slate-200 lg:flex">
            <Planet />
            <div>
              <p className="font-display text-3xl font-semibold leading-tight text-white">{t("auth.title")}</p>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                {["auth.point1", "auth.point2", "auth.point3"].map((key) => (
                  <li key={key} className="flex gap-2.5">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-sky" /> {t(key)}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
        <main className={cn("flex flex-1 justify-center px-4 py-8 sm:py-12", !wide && "items-start sm:items-center")}>
          <div className={cn("w-full", maxWidth)}>{children}</div>
        </main>
      </div>
    </div>
  );
}
