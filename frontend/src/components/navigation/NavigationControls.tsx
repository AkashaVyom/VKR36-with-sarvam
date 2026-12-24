"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/providers/ThemeProvider";
import { useI18n } from "@/providers/I18nProvider";
import { Button } from "@/components/ui/Button";
import type { LocaleCode } from "@/types";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "light" ? "Switch to dark mode" : "Switch to light mode";
  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={label} title={label}>
      {theme === "light" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
    </Button>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();
  return (
    <select
      aria-label="Select language"
      value={locale}
      onChange={(e) => setLocale(e.target.value as LocaleCode)}
      className="h-10 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2 text-[13px] font-medium text-light-on-surface dark:border-[#263657] dark:bg-[#0c1530] dark:text-dark-on-surface"
    >
      <option value="en">English</option>
      <option value="te">తెలుగు</option>
      <option value="hi">हिन्दी</option>
    </select>
  );
}
