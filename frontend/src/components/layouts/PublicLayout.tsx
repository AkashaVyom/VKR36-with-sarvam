"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { buttonClass } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/providers/I18nProvider";
import { cn } from "@/lib/utilities/cn";

const AKVL = "https://akashavyomlabs.vercel.app";

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const { status } = useAuth();
  const pathname = usePathname();
  const links = [
    { href: "/", label: t("nav.home") },
    { href: "/solutions/agro", label: t("nav.agro") },
    { href: "/solutions/aqua", label: t("nav.aqua") },
    { href: "/solutions/retail", label: t("nav.retail") },
    { href: "/ai-calling", label: t("nav.ai") },
  ];
  const account = (
    <>
      {status === "authenticated" ? (
        <Link href="/workspaces" className={buttonClass({ size: "sm" })}>
          {t("nav.myShops")}
        </Link>
      ) : (
        <>
          <Link href="/login" className={buttonClass({ size: "sm", variant: "outline" })}>
            {t("nav.login")}
          </Link>
          <Link href="/register" className={buttonClass({ size: "sm" })}>
            {t("nav.getStarted")}
          </Link>
        </>
      )}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="dark sticky top-0 z-40 border-b border-navy-line bg-navy text-slate-100">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Vkr36Logo href="/" />
          <nav className="hidden items-center gap-6 text-sm font-medium lg:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={pathname === l.href ? "page" : undefined}
                className={cn("text-slate-300 hover:text-white", pathname === l.href && "text-dark-accent")}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            {account}
          </div>
          <div className="flex items-center gap-1 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label="Toggle menu"
              className="grid h-10 w-10 place-items-center rounded-md hover:bg-white/10"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-navy-line px-4 pb-5 pt-2 lg:hidden">
            <nav aria-label="Main, phone" className="flex flex-col text-[15px] font-medium">
              {links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center">
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <LanguageSwitcher />
              <div className="flex gap-2">{account}</div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="dark border-t border-navy-line bg-navy py-12 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:px-8">
          <div>
            <Vkr36Logo href="/" showTagline />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">{t("site.footer")}</p>
          </div>
          <FooterList title={t("nav.solutions")}>
            <Link href="/solutions/agro">VKR36 Agro</Link>
            <Link href="/solutions/aqua">VKR36 Aqua</Link>
            <Link href="/solutions/retail">VKR36 Retail</Link>
          </FooterList>
          <FooterList title="VKR36">
            <Link href="/ai-calling">{t("nav.ai")}</Link>
            <Link href="/login">{t("nav.login")}</Link>
            <Link href="/register">{t("nav.getStarted")}</Link>
          </FooterList>
          <FooterList title="AkashaVyom Labs">
            <a href={`${AKVL}/`}>{t("nav.home")}</a>
            <a href={`${AKVL}/privacy/`}>{t("site.privacy")}</a>
            <a href={`${AKVL}/terms/`}>{t("site.terms")}</a>
            <a href={`${AKVL}/contact/`}>{t("site.contact")}</a>
          </FooterList>
        </div>
        <p className="mx-auto mt-10 max-w-7xl border-t border-navy-line px-4 pt-6 text-xs text-slate-400 sm:px-6 lg:px-8">
          © 2026 AkashaVyom Labs
        </p>
      </footer>
    </div>
  );
}

function FooterList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      <ul className="mt-3 space-y-1 text-sm">
        {React.Children.map(children, (child) => (
          <li className="flex min-h-8 items-center [&>a:hover]:text-white">{child}</li>
        ))}
      </ul>
    </div>
  );
}
