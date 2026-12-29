"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export function Pagination({
  page,
  pages,
  limit,
  total,
  onPageChange,
  onLimitChange,
  itemLabel = "rows",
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
    <div className="flex flex-col items-start gap-3 border-t border-hairline px-5 py-3.5 text-[12.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
      <p className="gk-tabular font-medium leading-[1.4]">
        Showing {start} to {end} of {total} {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 font-medium">
          <span>Rows per page</span>
          <select
            value={limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            className="h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-2.5 text-[12.5px] font-semibold text-ink hover:border-ink max-md:min-h-11"
            aria-label="Rows for each page"
          >
            {[25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex size-9 items-center justify-center rounded-[10px] border border-line-strong bg-surface text-ink-soft transition-colors duration-150 ease-ui hover:border-ink hover:text-ink disabled:pointer-events-none disabled:border-hairline disabled:text-muted max-md:size-11"
          >
            <ChevronLeftIcon size={16} />
          </button>
          <span className="gk-tabular min-w-[88px] text-center text-[12.5px] font-semibold text-ink-soft">
            Page {page} of {safePages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page >= safePages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex size-9 items-center justify-center rounded-[10px] border border-line-strong bg-surface text-ink-soft transition-colors duration-150 ease-ui hover:border-ink hover:text-ink disabled:pointer-events-none disabled:border-hairline disabled:text-muted max-md:size-11"
          >
            <ChevronRightIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
