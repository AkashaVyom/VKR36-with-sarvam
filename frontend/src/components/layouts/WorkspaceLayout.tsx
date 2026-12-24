"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ClipboardList,
  LayoutDashboard,
  Package,
  PhoneCall,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { AppFrame } from "./AppFrame";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { getWorkspaceNavItems } from "@/config/navigation";
import { getIndustryConfig } from "@/config/industries";
import { DEMO_WORKSPACES } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { employeesApi } from "@/lib/api/employees";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/providers/I18nProvider";

const ICONS: Record<string, LucideIcon> = {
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

interface Shop {
  name: string;
  industry: string;
}
/** Names already loaded in this visit, so the side menu does not blink between pages. */
const known = new Map<string, Shop>();

function useShop(workspaceId: string, given?: Shop): Shop | null {
  const { status } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const name = given?.name;
  const industry = given?.industry;
  useEffect(() => {
    if (name && industry) {
      known.set(workspaceId, { name, industry });
      return;
    }
    if (isDemoModeEnabled() || status !== "authenticated") return;
    let live = true;
    employeesApi
      .getTenantProfile(workspaceId)
      .then(({ data }) => {
        const loaded = { name: data.display_name, industry: data.industry_code.toLowerCase() };
        known.set(workspaceId, loaded);
        if (live) setShop(loaded);
      })
      .catch(() => undefined); // the page itself shows what went wrong
    return () => {
      live = false;
    };
  }, [workspaceId, status, name, industry]);
  if (given) return given;
  if (isDemoModeEnabled()) return DEMO_WORKSPACES.find((w) => w.id === workspaceId) ?? DEMO_WORKSPACES[0] ?? null;
  return shop ?? known.get(workspaceId) ?? null;
}

export function WorkspaceLayout({
  workspaceId,
  industry,
  workspaceName,
  children,
}: {
  workspaceId: string;
  /** Leave both out to load them for this workspace. */
  industry?: string;
  workspaceName?: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const shop = useShop(workspaceId, workspaceName && industry ? { name: workspaceName, industry } : undefined);
  const base = `/workspace/${workspaceId}`;

  return (
    <AuthGuard>
      <AppFrame
        home={`${base}/dashboard`}
        profileHref={`${base}/profile`}
        menuLabel="Workspace menu"
        items={getWorkspaceNavItems(workspaceId).map((item) => ({
          href: item.href,
          label: t(item.labelKey, item.fallbackLabel),
          icon: ICONS[item.iconName] ?? LayoutDashboard,
          also: item.also,
        }))}
        top={
          <>
            <p className="truncate text-sm font-semibold text-white" title={shop?.name}>
              {shop?.name ?? "…"}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-dark-accent">{shop ? getIndustryConfig(shop.industry).name : " "}</span>
              <Link
                href="/workspaces"
                className="inline-flex min-h-8 items-center gap-1 text-slate-300 hover:text-white"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> {t("nav.switch", "Switch")}
              </Link>
            </div>
          </>
        }
        tools={
          <>
            <form
              role="search"
              className="relative hidden w-full max-w-sm sm:block"
              onSubmit={(e) => {
                e.preventDefault();
                router.push(`${base}/products?q=${encodeURIComponent(query.trim())}`);
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={100}
                aria-label={t("common.searchPlaceholder")}
                placeholder={t("common.searchPlaceholder")}
                className="h-10 w-full rounded-md border border-[#263657] bg-white/[0.06] pl-9 pr-3 text-sm text-white placeholder:text-slate-400"
              />
            </form>
            <Link
              href={`${base}/inventory`}
              className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label={t("nav.alerts", "Stock alerts")}
              title={t("nav.alerts", "Stock alerts")}
            >
              <Bell className="h-[18px] w-[18px]" />
            </Link>
          </>
        }
      >
        {children}
      </AppFrame>
    </AuthGuard>
  );
}
