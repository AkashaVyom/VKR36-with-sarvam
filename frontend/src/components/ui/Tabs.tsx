"use client";

import React from "react";
import { cn } from "@/lib/utilities/cn";

export interface TabItem {
  id: string;
  label: string;
  badge?: string;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ items, activeId, onChange, className }: TabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex flex-wrap gap-1 border-b border-light-outline-variant dark:border-dark-outline-variant",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              active
                ? "border-accent-brand text-accent-brand dark:border-dark-accent dark:text-dark-accent"
                : "border-transparent text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface"
            )}
          >
            <span>{item.label}</span>
            {item.badge && (
              <span className="rounded-full bg-light-surface-container-low px-2 py-0.5 text-xs dark:bg-dark-surface-container">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

