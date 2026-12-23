"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { Pagination } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/feedback/FeedbackStates";
import { cn } from "@/lib/utilities/cn";

export interface ColumnDef<T> {
  key: keyof T | string;
  header: string;
  sortable?: boolean;
  align?: "left" | "right";
  render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnDef<T>[];
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  pageSize = 8,
  emptyTitle = "No records found",
  emptyDescription = "Adjust your filters or wait for Phase 02+ backend sync.",
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const av = (a as Record<string, unknown>)[sortKey];
      const bv = (b as Record<string, unknown>)[sortKey];
      const cmp = String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [data, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-light-outline-variant bg-light-surface-container-low/70 text-xs uppercase tracking-wider text-light-on-surface-variant dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
            <tr>
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={cn("px-4 py-3 font-semibold", col.align === "right" && "text-right")}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => {
                        const k = String(col.key);
                        if (sortKey === k) setSortAsc(!sortAsc);
                        else {
                          setSortKey(k);
                          setSortAsc(true);
                        }
                      }}
                      className="inline-flex items-center gap-1 hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    >
                      <span>{col.header}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
            {paged.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container/50"
              >
                {columns.map((col) => (
                  <td
                    key={String(col.key)}
                    className={cn(
                      "px-4 py-3 text-light-on-surface dark:text-dark-on-surface",
                      col.align === "right" && "text-right tabular-nums"
                    )}
                  >
                    {col.render
                      ? col.render(row)
                      : String((row as Record<string, unknown>)[String(col.key)] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} />}
    </div>
  );
}

