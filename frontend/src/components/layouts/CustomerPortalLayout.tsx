"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, ShoppingBag, ClipboardCheck, FileText, IndianRupee, MessageSquare } from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { getCustomerPortalNavItems } from "@/config/navigation";
import { cn } from "@/lib/utilities/cn";

const PORTAL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  Package,
  ShoppingBag,
  ClipboardCheck,
  FileText,
  IndianRupee,
  MessageSquare,
};

export function CustomerPortalLayout({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const items = getCustomerPortalNavItems(workspaceId);

  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col bg-light-surface pb-16 text-light-on-surface lg:pb-0 dark:bg-dark-surface dark:text-dark-on-surface">
      <DemoDataBanner />
      <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Vkr36Logo href={`/customer/${workspaceId}/dashboard`} />
            <span className="hidden rounded-full bg-light-accent-container px-2.5 py-0.5 text-xs font-medium text-light-on-accent-container sm:inline">
              Dealer Portal
            </span>
          </div>
          <nav className="hidden items-center gap-4 text-sm font-medium lg:flex">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "hover:text-accent-brand",
                  pathname === item.href && "font-semibold text-accent-brand dark:text-dark-accent"
                )}
              >
                {item.fallbackLabel}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>

      <nav
        aria-label="Mobile Customer Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-light-outline-variant bg-light-surface-container-lowest py-2 lg:hidden dark:border-dark-outline-variant dark:bg-dark-surface-container-low"
      >
        {items.slice(0, 5).map((item) => {
          const Icon = PORTAL_ICONS[item.iconName] ?? Home;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 text-[11px]",
                active ? "font-semibold text-accent-brand dark:text-dark-accent" : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.fallbackLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
    </AuthGuard>
  );
}

