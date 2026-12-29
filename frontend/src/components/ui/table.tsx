"use client";

import {
  flexRender,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { useMemo, type ReactNode } from "react";

import { cx } from "@/lib/format";

import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "./icons";
import { Pagination } from "./pagination";
import { SkeletonTableRows } from "./skeleton";

import type { TableDensity } from "./table-density";

const features = tableFeatures({
  rowPaginationFeature,
  rowSortingFeature,
  rowSelectionFeature,
});

const EMPTY_ROWS: never[] = [];

export type SortState = { id: string; desc: boolean } | null;

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  sortKey?: string;
  sticky?: boolean;
  mobile?: boolean;
  headerHidden?: boolean;
  className?: string;
  headerClassName?: string;
};

export function DataTable<TData extends object>({
  data,
  columns,
  rowId,
  caption,
  total,
  page,
  limit,
  pages,
  onPageChange,
  onLimitChange,
  sort = null,
  onSortChange,
  loading = false,
  error,
  onRetry,
  empty,
  onRowClick,
  selectedIds,
  onSelectedIdsChange,
  density = "comfortable",
  itemLabel = "rows",
  mobilePrimaryColumnId,
  bulkActions,
  hidePagination = false,
  embedded = false,
}: {
  data: TData[];
  columns: DataTableColumn<TData>[];
  rowId: (row: TData) => string;
  caption: string;
  total: number;
  page: number;
  limit: number;
  pages: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  sort?: SortState;
  onSortChange?: (next: SortState) => void;
  loading?: boolean;
  error?: { message: string; nextStep?: string } | null;
  onRetry?: () => void;
  empty?: ReactNode;
  onRowClick?: (row: TData) => void;
  selectedIds?: Set<string>;
  onSelectedIdsChange?: (ids: Set<string>) => void;
  density?: TableDensity;
  itemLabel?: string;
  mobilePrimaryColumnId?: string;
  bulkActions?: (selected: Set<string>, clear: () => void) => ReactNode;
  hidePagination?: boolean;
  embedded?: boolean;
}) {
  const selectionEnabled = Boolean(onSelectedIdsChange);
  const rows = loading || error ? EMPTY_ROWS : (data ?? EMPTY_ROWS);

  const tableColumns = useMemo(() => {
    const defs: ColumnDef<typeof features, TData>[] = [];
    if (selectionEnabled) {
      defs.push({
        id: "__select",
        accessorFn: () => "",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={row.getIsSelected()}
            onChange={() => row.toggleSelected()}
            onClick={(event) => event.stopPropagation()}
            aria-label="Select row"
            className="size-4 cursor-pointer accent-accent align-middle"
          />
        ),
      });
    }
    for (const column of columns) {
      defs.push({
        id: column.id,
        accessorFn: () => "",
        header: column.header,
        enableSorting: Boolean(column.sortKey && onSortChange),
        cell: ({ row }) => column.cell(row.original),
      });
    }
    return defs;
  }, [columns, onSortChange, selectionEnabled]);

  const columnById = useMemo(
    () => new Map(columns.map((column) => [column.id, column])),
    [columns],
  );

  const pagination = useMemo<PaginationState>(
    () => ({ pageIndex: Math.max(0, page - 1), pageSize: limit }),
    [page, limit],
  );

  const sorting = useMemo<SortingState>(
    () => (sort ? [{ id: sort.id, desc: sort.desc }] : []),
    [sort],
  );

  const rowSelection = useMemo<RowSelectionState>(() => {
    const state: RowSelectionState = {};
    if (selectedIds) {
      for (const id of selectedIds) {
        state[id] = true;
      }
    }
    return state;
  }, [selectedIds]);

  const table = useTable<typeof features, TData>({
    features,
    data: rows,
    columns: tableColumns,
    getRowId: (row) => rowId(row),
    state: { pagination, sorting, rowSelection },
    manualPagination: true,
    manualSorting: true,
    rowCount: total,
    enableRowSelection: selectionEnabled,
    onRowSelectionChange: (updater) => {
      if (!onSelectedIdsChange) {
        return;
      }
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater;
      onSelectedIdsChange(
        new Set(Object.keys(next).filter((key) => next[key])),
      );
    },
    onPaginationChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(pagination) : updater;
      if (next.pageSize !== limit) {
        onLimitChange(next.pageSize);
      } else if (next.pageIndex + 1 !== page) {
        onPageChange(next.pageIndex + 1);
      }
    },
    onSortingChange: (updater) => {
      if (!onSortChange) {
        return;
      }
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const first = next[0];
      onSortChange(first ? { id: first.id, desc: Boolean(first.desc) } : null);
    },
  });

  const selectAll = table.getIsAllPageRowsSelected();
  const someSelected = table.getIsSomePageRowsSelected();
  const hasRows = rows.length > 0;
  const gridColumns = columns.length + (selectionEnabled ? 1 : 0);
  const rowPy = density === "compact" ? "py-2.5" : "py-3.5";

  const mobileColumns = columns.filter(
    (column) =>
      column.mobile === true ||
      (column.mobile !== false && !column.headerHidden),
  );
  const primaryColumn =
    mobileColumns.find((column) => column.id === mobilePrimaryColumnId) ??
    mobileColumns[0];
  const secondaryMobileColumns = mobileColumns.filter(
    (column) => column.id !== primaryColumn?.id,
  );

  function toggleSort(column: DataTableColumn<TData>) {
    if (!column.sortKey || !onSortChange) {
      return;
    }
    if (sort && sort.id === column.sortKey) {
      onSortChange(sort.desc ? null : { id: column.sortKey, desc: true });
    } else {
      onSortChange({ id: column.sortKey, desc: false });
    }
  }

  function handleRowKeyDown(
    event: React.KeyboardEvent<HTMLElement>,
    row: TData,
  ) {
    if (event.key === "Enter" && onRowClick) {
      const target = event.target as HTMLElement;
      if (target.closest("button,a,input,select,textarea")) {
        return;
      }
      event.preventDefault();
      onRowClick(row);
      return;
    }
    if (event.key === " " && onSelectedIdsChange && selectedIds) {
      const target = event.target as HTMLElement;
      if (target.closest("button,a,input,select,textarea")) {
        return;
      }
      event.preventDefault();
      const id = rowId(row);
      const next = new Set(selectedIds);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      onSelectedIdsChange(next);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const container = event.currentTarget.closest("[data-table-rows]");
      if (!container) {
        return;
      }
      const items = Array.from(
        container.querySelectorAll<HTMLElement>("[data-table-row]"),
      );
      const index = items.indexOf(event.currentTarget);
      const nextIndex = event.key === "ArrowDown" ? index + 1 : index - 1;
      const nextItem = items[nextIndex];
      if (nextItem) {
        event.preventDefault();
        nextItem.focus();
      }
    }
  }

  const clearSelection = () => onSelectedIdsChange?.(new Set());

  return (
    <div
      className={cx(
        embedded
          ? "min-w-0"
          : "overflow-hidden rounded-[22px] border border-hairline bg-surface shadow-[var(--shadow-panel)] max-md:rounded-[18px]",
      )}
    >
      {selectionEnabled && selectedIds && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tag-border bg-gold-soft px-5 py-2.5">
          <p className="gk-tabular text-[12.5px] font-semibold leading-[1.4] text-gold-ink">
            {selectedIds.size} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions ? bulkActions(selectedIds, clearSelection) : null}
            <button
              type="button"
              onClick={clearSelection}
              className="min-h-9 rounded-[9px] px-2 text-[12.5px] font-semibold leading-[1.4] text-gold-ink underline-offset-4 hover:underline"
            >
              Clear selection
            </button>
          </div>
        </div>
      ) : null}

      <div className="hidden md:block">
        <div className="gk-sheet-scroll max-h-[70vh] overflow-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{caption}</caption>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const column = columnById.get(header.column.id);
                    const isSelect = header.column.id === "__select";
                    const dataColumnIndex = columns.findIndex(
                      (item) => item.id === header.column.id,
                    );
                    const isFirstData = !isSelect && dataColumnIndex === 0;
                    const stickyClass = isSelect
                      ? "sticky left-0 z-30 bg-plate"
                      : isFirstData
                        ? selectionEnabled
                          ? "sticky left-11 z-20 bg-plate"
                          : "sticky left-0 z-20 bg-plate"
                        : "";
                    const sorted =
                      sort && column?.sortKey === sort.id
                        ? sort.desc
                          ? "descending"
                          : "ascending"
                        : undefined;

                    if (isSelect) {
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          className={cx(
                            "sticky top-0 z-30 w-11 border-y border-hairline bg-plate px-3 py-2.5 first:pl-4",
                            stickyClass,
                          )}
                        >
                          <span className="sr-only">Select</span>
                          <input
                            type="checkbox"
                            checked={selectAll}
                            ref={(element) => {
                              if (element) {
                                element.indeterminate =
                                  someSelected && !selectAll;
                              }
                            }}
                            onChange={(event) =>
                              table.toggleAllPageRowsSelected(
                                event.target.checked,
                              )
                            }
                            aria-label="Select all rows on this page"
                            className="size-4 cursor-pointer accent-accent align-middle"
                          />
                        </th>
                      );
                    }

                    if (!column) {
                      return null;
                    }

                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={sorted ?? "none"}
                        className={cx(
                          "sticky top-0 z-20 whitespace-nowrap border-y border-hairline bg-plate px-3.5 py-2.5 text-[12px] font-semibold leading-[1.4] text-muted first:pl-5 last:pr-5",
                          column.align === "right" ? "text-right" : "text-left",
                          stickyClass,
                          column.headerClassName,
                        )}
                      >
                        {column.headerHidden ? (
                          <span className="sr-only">{column.header}</span>
                        ) : column.sortKey && onSortChange ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column)}
                            className={cx(
                              "inline-flex min-h-8 items-center gap-1 text-[12px] font-semibold leading-[1.4] transition-colors duration-150 ease-ui hover:text-ink",
                              sorted ? "text-ink" : "text-muted",
                            )}
                          >
                            {column.header}
                            {sorted === "ascending" ? (
                              <ArrowUpIcon size={12} />
                            ) : sorted === "descending" ? (
                              <ArrowDownIcon size={12} />
                            ) : (
                              <ChevronsUpDownIcon
                                size={12}
                                className="text-card-border-hover"
                              />
                            )}
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody data-table-rows>
              {loading ? (
                <SkeletonTableRows rows={5} columns={gridColumns} />
              ) : error ? (
                <tr>
                  <td
                    colSpan={gridColumns}
                    className="border-b border-hairline bg-danger-soft px-5 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[13.5px] font-semibold leading-[1.45] text-danger">
                          {error.message}
                        </p>
                        {error.nextStep ? (
                          <p className="mt-0.5 text-[12.5px] leading-[1.5] text-ink-soft">
                            {error.nextStep}
                          </p>
                        ) : null}
                      </div>
                      {onRetry ? (
                        <button
                          type="button"
                          onClick={onRetry}
                          className="h-9 rounded-[10px] border border-line-strong bg-surface px-3.5 text-[12.5px] font-semibold text-ink transition-colors duration-150 ease-ui hover:border-ink"
                        >
                          Retry
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : !hasRows ? (
                <tr>
                  <td colSpan={gridColumns} className="p-0">
                    {empty}
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => {
                  const selected = row.getIsSelected();
                  return (
                    <tr
                      key={row.id}
                      data-table-row
                      tabIndex={0}
                      onClick={(event) => {
                        if (!onRowClick) {
                          return;
                        }
                        const target = event.target as HTMLElement;
                        if (
                          target.closest(
                            "button,a,input,select,textarea,[role=menuitem]",
                          )
                        ) {
                          return;
                        }
                        onRowClick(row.original);
                      }}
                      onKeyDown={(event) =>
                        handleRowKeyDown(event, row.original)
                      }
                      className={cx(
                        "group border-b border-hairline transition-colors duration-150 ease-ui last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus",
                        selected
                          ? "bg-selected-row"
                          : onRowClick
                            ? "hover:bg-row-hover"
                            : "",
                        onRowClick ? "cursor-pointer" : "",
                      )}
                    >
                      {row.getAllCells().map((cell) => {
                        const column = columnById.get(cell.column.id);
                        const isSelect = cell.column.id === "__select";
                        const dataColumnIndex = columns.findIndex(
                          (item) => item.id === cell.column.id,
                        );
                        const isFirstData = !isSelect && dataColumnIndex === 0;
                        return (
                          <td
                            key={cell.id}
                            className={cx(
                              "px-3.5 align-middle text-[13.5px] leading-[1.45] text-ink first:pl-5 last:pr-5",
                              rowPy,
                              column?.align === "right"
                                ? "text-right"
                                : "text-left",
                              isSelect
                                ? "sticky left-0 z-10 w-11 bg-surface px-3 group-hover:bg-row-hover"
                                : isFirstData
                                  ? cx(
                                      "sticky z-10 bg-surface group-hover:bg-row-hover",
                                      selectionEnabled ? "left-11" : "left-0",
                                      selected
                                        ? "relative bg-selected-row before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-accent group-hover:bg-selected-row"
                                        : "",
                                    )
                                  : "",
                              column?.className,
                            )}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="md:hidden">
        {loading ? (
          <div className="flex flex-col gap-3 p-3.5" aria-hidden="true">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="flex flex-col gap-2.5 rounded-[15px] border border-hairline p-3.5"
              >
                <div className="gk-shimmer h-3 w-1/3 rounded-[6px]" />
                <div className="gk-shimmer h-3 w-full rounded-[6px]" />
                <div className="gk-shimmer h-3 w-2/3 rounded-[6px]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-danger-soft p-4">
            <p className="text-[13.5px] font-semibold text-danger">
              {error.message}
            </p>
            {error.nextStep ? (
              <p className="mt-1 text-[12.5px] text-ink-soft">{error.nextStep}</p>
            ) : null}
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 h-10 rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13px] font-semibold text-ink"
              >
                Retry
              </button>
            ) : null}
          </div>
        ) : !hasRows ? (
          <div>{empty}</div>
        ) : (
          <div data-table-rows className="flex flex-col gap-2.5 p-3">
            {table.getRowModel().rows.map((row) => {
              const selected = row.getIsSelected();
              return (
                <article
                  key={row.id}
                  data-table-row
                  tabIndex={0}
                  onClick={(event) => {
                    if (!onRowClick) {
                      return;
                    }
                    const target = event.target as HTMLElement;
                    if (
                      target.closest(
                        "button,a,input,select,textarea,[role=menuitem]",
                      )
                    ) {
                      return;
                    }
                    onRowClick(row.original);
                  }}
                  onKeyDown={(event) => handleRowKeyDown(event, row.original)}
                  className={cx(
                    "relative rounded-[15px] border border-hairline p-3.5 transition-colors duration-150 ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                    selected
                      ? "border-tag-border bg-selected-row before:absolute before:bottom-3 before:left-0 before:top-3 before:w-[3px] before:rounded-r before:bg-accent"
                      : "bg-surface",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    {selectionEnabled ? (
                      <label className="-m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          checked={row.getIsSelected()}
                          onChange={() => row.toggleSelected()}
                          onClick={(event) => event.stopPropagation()}
                          aria-label="Select row"
                          className="size-4 cursor-pointer accent-accent"
                        />
                      </label>
                    ) : null}
                    <div className="min-w-0 flex-1 text-[14px] leading-[1.45] text-ink">
                      {primaryColumn
                        ? primaryColumn.cell(row.original)
                        : null}
                    </div>
                  </div>
                  {secondaryMobileColumns.length > 0 ? (
                    <dl className="mt-3 flex flex-col gap-1.5 border-t border-hairline pt-2.5">
                      {secondaryMobileColumns.map((column) => (
                        <div
                          key={column.id}
                          className="flex items-start justify-between gap-4"
                        >
                          <dt className="shrink-0 pt-0.5 text-[12px] font-semibold leading-[1.4] text-muted">
                            {column.header}
                          </dt>
                          <dd className="min-w-0 text-right text-[13px] leading-[1.45] text-ink">
                            {column.cell(row.original)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {total > 0 && !hidePagination ? (
        <Pagination
          page={page}
          pages={pages}
          limit={limit}
          total={total}
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
          itemLabel={itemLabel}
        />
      ) : null}
    </div>
  );
}
