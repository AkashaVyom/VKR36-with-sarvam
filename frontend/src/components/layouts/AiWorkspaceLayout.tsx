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
          { label: "Copilot", href: base },
          { label: "Agents", href: `${base}/agents` },
          { label: "Workflows", href: `${base}/workflows` },
          { label: "HITL Approvals", href: `${base}/approvals` },
          { label: "FastMCP Tools", href: `${base}/tools` },
          { label: "Knowledge (RAG)", href: `${base}/knowledge` },
          { label: "Audit Logs", href: `${base}/logs` },
        ]
      : [
          { label: "Overview", href: base },
          { label: "Live Monitor", href: `${base}/live` },
          { label: "Voice Agents", href: `${base}/agents` },
          { label: "Call History", href: `${base}/history` },
          { label: "Scheduled", href: `${base}/scheduled` },
          { label: "Usage & Budget", href: `${base}/usage` },
        ];

  return (
    <WorkspaceLayout workspaceId={workspaceId}>
      <div className="mb-6 flex flex-wrap gap-2 border-b border-light-outline-variant pb-3 dark:border-dark-outline-variant">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-primary-brand text-white dark:bg-dark-accent dark:text-dark-on-accent"
                  : "bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container dark:bg-dark-surface-container dark:text-dark-on-surface-variant"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
      {children}
    </WorkspaceLayout>
  );
}

