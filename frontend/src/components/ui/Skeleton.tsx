import React from "react";
import { cn } from "@/lib/utilities/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-light-surface-container-low dark:bg-dark-surface-container",
        className,
      )}
    />
  );
}

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-light-outline-variant px-4 py-3 text-sm dark:border-dark-outline-variant">
      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Page {page} of {Math.max(1, totalPages)}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-9 rounded-md border border-light-outline-variant px-3 text-[13px] font-medium hover:border-accent-brand disabled:opacity-40 dark:border-dark-outline-variant"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-9 rounded-md border border-light-outline-variant px-3 text-[13px] font-medium hover:border-accent-brand disabled:opacity-40 dark:border-dark-outline-variant"
        >
          Next
        </button>
      </div>
    </div>
  );
}
