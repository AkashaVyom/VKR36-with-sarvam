"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  BookOpen,
  Users,
  Truck,
  ClipboardList,
  Bot,
  PhoneCall,
  BarChart3,
  ShieldCheck,
  Settings,
  Bell,
  Menu,
  X,
  Search,
  UserCircle,
  ArrowLeftRight,
} from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { DemoDataBanner } from "@/components/feedback/FeedbackStates";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { getWorkspaceNavItems } from "@/config/navigation";
import { getIndustryConfig } from "@/config/industries";
import { useI18n } from "@/providers/I18nProvider";
import { cn } from "@/lib/utilities/cn";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  BookOpen,
  Users,
  Truck,
  ClipboardList,
  Bot,
  PhoneCall,
  BarChart3,
  ShieldCheck,
  Settings,
};

export function WorkspaceLayout({
  workspaceId,
  industry = "agro",
  workspaceName = "Sri Lakshmi Agro Distributors",
  children,
}: {
  workspaceId: string;
  industry?: string;
  workspaceName?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navItems = getWorkspaceNavItems(workspaceId);
  const industryCfg = getIndustryConfig(industry);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-primary-brand text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-700/60 px-4">
        <Vkr36Logo href={`/workspace/${workspaceId}/dashboard`} inverted />
        <button
          type="button"
          className="rounded p-1 text-slate-300 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="border-b border-slate-700/60 px-4 py-3">
        <p className="truncate text-xs font-semibold text-white">{workspaceName}</p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <Badge tone="accent" className="text-[10px]">{industryCfg.name}</Badge>
          <Link href="/workspaces" className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white">
            <ArrowLeftRight className="h-3 w-3" /> Switch
          </Link>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Workspace Navigation">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.iconName] ?? LayoutDashboard;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-accent-brand text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(item.labelKey, item.fallbackLabel)}</span>
              </span>
              {item.badge && (
                <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <DemoDataBanner />
      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 md:block">{sidebarContent}</aside>

        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div className="w-64">{sidebarContent}</div>
            <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-light-outline-variant bg-light-surface-container-lowest px-4 sm:px-6 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                className="rounded-md p-1.5 text-light-on-surface-variant hover:bg-light-surface-container-low md:hidden dark:text-dark-on-surface-variant"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="relative hidden max-w-sm flex-1 sm:block">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-light-outline" />
                <Input placeholder={t("common.searchPlaceholder")} className="pl-8" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              <Link
                href={`/workspace/${workspaceId}/notifications`}
                className="rounded-md p-2 text-light-on-surface-variant hover:bg-light-surface-container-low dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <Link
                href={`/workspace/${workspaceId}/profile`}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <UserCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Owner</span>
              </Link>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
    </AuthGuard>
  );
}

