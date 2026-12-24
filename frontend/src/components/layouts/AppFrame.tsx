"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/providers/I18nProvider";
import { cn } from "@/lib/utilities/cn";

export interface FrameItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Other addresses that belong to the same menu entry. */
  also?: string[];
}

/** The signed-in frame: navy side menu and top bar around a light or dark page. */
export function AppFrame({
  home,
  items,
  menuLabel,
  top,
  tools,
  profileHref,
  children,
}: {
  home: string;
  items: FrameItem[];
  menuLabel: string;
  /** Shown above the menu, such as the business name. */
  top: React.ReactNode;
  /** Shown at the left of the top bar. */
  tools?: React.ReactNode;
  profileHref: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const name = user?.full_name?.trim() || user?.email || "";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const menu = (
    <div className="dark flex h-full flex-col bg-navy text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Vkr36Logo href={home} />
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-md text-slate-300 hover:bg-white/10 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mx-3 rounded-lg border border-navy-line bg-white/[0.03] p-3">{top}</div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label={menuLabel}>
        {items.map(({ href, label, icon: Icon, also }) => {
          const active = [href, ...(also ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
                active ? "bg-accent-brand text-white" : "text-slate-300 hover:bg-white/[0.07] hover:text-white",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-navy-line p-3">
        <button
          type="button"
          onClick={() => void logout()}
          className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" /> {t("nav.logout", "Sign out")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <DemoDataBanner />
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 lg:block">{menu}</aside>
        {open && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label={menuLabel}>
            <div className="w-72 max-w-[85vw]">{menu}</div>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="flex-1 bg-black/60"
              onClick={() => setOpen(false)}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="dark sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-navy-line bg-navy px-3 text-slate-100 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <button
                type="button"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-slate-200 hover:bg-white/10 lg:hidden"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              {tools}
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              <Link
                href={profileHref}
                title={name || undefined}
                aria-label={name ? `${name}, ${t("nav.profile", "Profile")}` : t("nav.profile", "Profile")}
                className="inline-flex min-h-10 items-center gap-2 rounded-md px-1.5 text-[13px] font-medium hover:bg-white/10 sm:px-2"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-brand text-xs font-semibold text-white">
                  {(name[0] ?? "?").toUpperCase()}
                </span>
                <span className="hidden max-w-[9rem] truncate md:inline">{name.split(" ")[0]}</span>
              </Link>
            </div>
          </header>
          <main className="w-full max-w-7xl flex-1 p-4 pb-12 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
