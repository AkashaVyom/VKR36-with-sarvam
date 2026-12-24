"use client";

import React from "react";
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
import { AppFrame, type FrameItem } from "./AppFrame";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { BackendStatusBadge } from "@/components/shared/BackendStatusBadge";

const ITEMS: FrameItem[] = [
  { href: "/platform/dashboard", label: "Overview", icon: Activity },
  { href: "/platform/tenants", label: "Businesses", icon: Building2 },
  { href: "/platform/users", label: "Users", icon: Users },
  { href: "/platform/provisioning", label: "Setup jobs", icon: ServerCog },
  { href: "/platform/industries", label: "Industries", icon: Layers },
  { href: "/platform/database", label: "Database updates", icon: Database },
  { href: "/platform/usage", label: "Storage", icon: Gauge },
  { href: "/platform/audit", label: "Activity log", icon: FileSearch },
  { href: "/platform/settings", label: "Features", icon: Settings2 },
];

export function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requirePlatformAdmin>
      <AppFrame
        home="/platform/dashboard"
        profileHref="/workspaces"
        menuLabel="Platform menu"
        items={ITEMS}
        top={
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="h-4 w-4 text-dark-accent" /> Platform admin
          </p>
        }
        tools={<BackendStatusBadge />}
      >
        {children}
      </AppFrame>
    </AuthGuard>
  );
}
