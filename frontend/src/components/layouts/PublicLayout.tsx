"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/providers/I18nProvider";

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <header className="sticky top-0 z-40 border-b border-light-outline-variant bg-light-surface-container-lowest/95 backdrop-blur dark:border-dark-outline-variant dark:bg-dark-surface-container-low/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Vkr36Logo href="/" showTagline />
          <nav className="hidden items-center gap-5 text-sm font-medium lg:flex" aria-label="Primary">
            <Link href="/" className="hover:text-accent-brand">{t("nav.home")}</Link>
            <Link href="/solutions/agro" className="hover:text-accent-brand">Agro</Link>
            <Link href="/solutions/aqua" className="hover:text-accent-brand">Aqua</Link>
            <Link href="/solutions/retail" className="hover:text-accent-brand">Retail</Link>
            <Link href="/ai-calling" className="hover:text-accent-brand">{t("nav.aiCalling")}</Link>
            <Link href="/workspaces" className="hover:text-accent-brand">Workspaces</Link>
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            <Link href="/login">
              <Button variant="outline" size="sm">{t("nav.login")}</Button>
            </Link>
            <Link href="/register">
              <Button variant="primary" size="sm">{t("nav.getStarted")}</Button>
            </Link>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle menu">
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {mobileOpen && (
          <div className="border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-4 lg:hidden dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <Link href="/" onClick={() => setMobileOpen(false)}>{t("nav.home")}</Link>
              <Link href="/solutions/agro" onClick={() => setMobileOpen(false)}>Agro Solution</Link>
              <Link href="/solutions/aqua" onClick={() => setMobileOpen(false)}>Aqua Solution</Link>
              <Link href="/solutions/retail" onClick={() => setMobileOpen(false)}>Retail Solution</Link>
              <Link href="/ai-calling" onClick={() => setMobileOpen(false)}>{t("nav.aiCalling")}</Link>
              <Link href="/workspaces" onClick={() => setMobileOpen(false)}>Workspaces</Link>
              <div className="flex items-center justify-between pt-2">
                <LanguageSwitcher />
                <div className="flex gap-2">
                  <Link href="/login"><Button variant="outline" size="sm">{t("nav.login")}</Button></Link>
                  <Link href="/register"><Button size="sm">{t("nav.getStarted")}</Button></Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-light-outline-variant bg-primary-brand py-10 text-slate-200 dark:border-dark-outline-variant">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <Vkr36Logo href="/" inverted showTagline />
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Intelligence for Every Business. Multi-tenant distribution management by AkashaVyom Labs.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Industries</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-300">
              <li><Link href="/solutions/agro" className="hover:text-white">VKR36 Agro (Pesticides)</Link></li>
              <li><Link href="/solutions/aqua" className="hover:text-white">VKR36 Aqua (Aquaculture)</Link></li>
              <li><Link href="/solutions/retail" className="hover:text-white">VKR36 Retail (Kirana / FMCG)</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-300">
              <li><Link href="/ai-calling" className="hover:text-white">Sarvam AI Calling</Link></li>
              <li><Link href="/workspaces" className="hover:text-white">Workspace Portal</Link></li>
              <li><Link href="/platform/dashboard" className="hover:text-white">Platform Super Admin</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Governance</h4>
            <p className="mt-3 text-xs text-slate-300">
              Dedicated PostgreSQL database per tenant, JWT + RBAC, and human-approved AI execution.
            </p>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-slate-700/60 px-4 pt-6 text-xs text-slate-400 sm:px-6 lg:px-8">
          © 2026 AkashaVyom Labs. VKR36 — Phase 01 Master Frontend.
        </div>
      </footer>
    </div>
  );
}

