"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export function Pagination({
  page,
  pages,
  limit,
  total,
  onPageChange,
  onLimitChange,
  itemLabel = "ROWS",
}: {
  page: number;
  pages: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  itemLabel?: string;
}) {
  const safePages = Math.max(1, pages);
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-4 py-3">
      <p className="gk-tabular font-mono text-[11px] uppercase leading-[1.4] tracking-[0.08em] text-muted">
        {start}-{end} OF {total} {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          <span>Page size</span>
          <select
            value={limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            className="h-8 rounded-lg border border-card-border bg-surface px-2 font-mono text-[11px] text-ink hover:border-card-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-md:h-11"
            aria-label="Rows for each page"
          >
            {[25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-card-border bg-surface text-ink-soft transition-colors duration-150 ease-ui hover:border-card-border-hover hover:text-ink disabled:pointer-events-none disabled:border-hairline disabled:text-muted max-md:size-11"
          >
            <ChevronLeftIcon size={16} />
          </button>
          <span className="gk-tabular min-w-[72px] text-center font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            {page} / {safePages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page >= safePages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-card-border bg-surface text-ink-soft transition-colors duration-150 ease-ui hover:border-card-border-hover hover:text-ink disabled:pointer-events-none disabled:border-hairline disabled:text-muted max-md:size-11"
          >
            <ChevronRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
