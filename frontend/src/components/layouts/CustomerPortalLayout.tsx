"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  FileText,
  Home,
  IndianRupee,
  MessageSquare,
  Package,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { getCustomerPortalNavItems } from "@/config/navigation";
import { isDemoModeEnabled } from "@/lib/api/client";
import { cn } from "@/lib/utilities/cn";

const ICONS: Record<string, LucideIcon> = {
  Home,
  Package,
  ShoppingBag,
  ClipboardCheck,
  FileText,
  IndianRupee,
  MessageSquare,
};

export function CustomerPortalLayout({ workspaceId, children }: { workspaceId: string; children: React.ReactNode }) {
  const pathname = usePathname();
  // The dealer portal is still a preview, so its menu shows only with sample data.
  const items = isDemoModeEnabled() ? getCustomerPortalNavItems(workspaceId) : [];

  return (
    <AuthGuard>
      <div className={cn("flex min-h-screen flex-col", items.length > 0 && "pb-16 lg:pb-0")}>
        <DemoDataBanner />
        <header className="dark sticky top-0 z-30 border-b border-navy-line bg-navy text-slate-100">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Vkr36Logo href={items.length ? `/customer/${workspaceId}/dashboard` : "/workspaces"} />
            {items.length > 0 && (
              <nav className="hidden items-center gap-5 text-sm font-medium lg:flex" aria-label="Dealer portal">
                {items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn(
                      "text-slate-300 hover:text-white",
                      pathname === item.href && "font-semibold text-dark-accent",
                    )}
                  >
                    {item.fallbackLabel}
                  </Link>
                ))}
              </nav>
            )}
            <div className="flex items-center gap-1 sm:gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:py-8">{children}</main>
        {items.length > 0 && (
          <nav
            aria-label="Dealer portal, phone"
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-navy-line bg-navy lg:hidden"
          >
            {items.map((item) => {
              const Icon = ICONS[item.iconName] ?? Home;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 text-[10px]",
                    active ? "font-semibold text-dark-accent" : "text-slate-300",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span>{item.shortLabel ?? item.fallbackLabel}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </AuthGuard>
  );
}
