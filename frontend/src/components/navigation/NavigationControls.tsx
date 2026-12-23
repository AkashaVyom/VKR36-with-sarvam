"use client";

import React from "react";
import Link from "next/link";
import { Globe, Moon, Sun, ChevronRight } from "lucide-react";
import { useTheme } from "@/providers/ThemeProvider";
import { useI18n } from "@/providers/I18nProvider";
import { Button } from "@/components/ui/Button";
import type { LocaleCode } from "@/types";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      title={theme === "light" ? "Dark mode" : "Light mode"}
    >
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </Button>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();
  return (
    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      <select
        aria-label="Select language"
        value={locale}
        onChange={(e) => setLocale(e.target.value as LocaleCode)}
        className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 text-xs text-light-on-surface focus:outline-none focus:ring-2 focus:ring-accent-brand dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface"
      >
        <option value="en">EN</option>
        <option value="te">తెలుగు</option>
        <option value="hi">हिन्दी</option>
      </select>
    </label>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {item.href ? (
            <Link href={item.href} className="hover:text-accent-brand hover:underline">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-light-on-surface dark:text-dark-on-surface">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

