"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { cn } from "@/lib/utilities/cn";

export function AiWorkspaceLayout({
  workspaceId,
  mode,
  children,
}: {
  workspaceId: string;
  mode: "ai" | "calling";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const base = `/workspace/${workspaceId}/${mode}`;

  const tabs =
    mode === "ai"
      ? [
          { label: "Chat", href: base },
          { label: "Agents", href: `${base}/agents` },
          { label: "Workflows", href: `${base}/workflows` },
          { label: "Approvals", href: `${base}/approvals` },
          { label: "Tools", href: `${base}/tools` },
          { label: "Shop information", href: `${base}/knowledge` },
          { label: "Activity log", href: `${base}/logs` },
        ]
      : [
          { label: "Overview", href: base },
          { label: "Live", href: `${base}/live` },
          { label: "Voice Agents", href: `${base}/agents` },
          { label: "Call History", href: `${base}/history` },
          { label: "Scheduled", href: `${base}/scheduled` },
          { label: "Usage", href: `${base}/usage` },
        ];

  return (
    <WorkspaceLayout workspaceId={workspaceId}>
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link key={tab.href} href={tab.href} className={cn("pill", active && "pill-on")}>
              {tab.label}
            </Link>
          );
        })}
      </div>
      {children}
    </WorkspaceLayout>
  );
}
