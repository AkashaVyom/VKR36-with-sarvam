"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Building2,
  Database,
  FileSearch,
  Gauge,
  Layers,
  ServerCog,
  Settings2,
  Shield,
  Users,
} from "lucide-react";
import { Vkr36Logo } from "@/components/shared/Vkr36Logo";
import { LanguageSwitcher, ThemeToggle } from "@/components/navigation/NavigationControls";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { BackendStatusBadge } from "@/components/shared/BackendStatusBadge";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utilities/cn";

export function PlatformLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = [
    { href: "/platform/dashboard", label: "Overview", icon: Activity },
    { href: "/platform/tenants", label: "Tenants", icon: Building2 },
    { href: "/platform/users", label: "Users", icon: Users },
    { href: "/platform/provisioning", label: "Provisioning", icon: ServerCog },
    { href: "/platform/industries", label: "Industries", icon: Layers },
    { href: "/platform/database", label: "DB & Migrations", icon: Database },
    { href: "/platform/usage", label: "Usage & Capacity", icon: Gauge },
    { href: "/platform/audit", label: "Audit Logs", icon: FileSearch },
    { href: "/platform/settings", label: "Feature Flags", icon: Settings2 },
  ];

  return (
    <AuthGuard requirePlatformAdmin>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface">
      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-light-outline-variant bg-primary-brand text-white md:flex">
          <div className="flex h-16 items-center border-b border-slate-700/60 px-5">
            <Vkr36Logo href="/platform/dashboard" inverted showTagline />
          </div>
          <div className="p-4">
            <Badge tone="accent" className="mb-4 w-full justify-center">
              <Shield className="h-3 w-3" /> Super Admin Console
            </Badge>
            <nav className="space-y-1">
              {nav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-accent-brand text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest px-4 sm:px-6 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold">AkashaVyom Labs — Platform Control Plane</span>
            </div>
            <div className="flex items-center gap-2">
              <BackendStatusBadge />
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
    </AuthGuard>
  );
}

