"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cx } from "@/lib/format";
import { filterModels } from "@/lib/models";

import { Button } from "./button";
import { CheckIcon, SearchIcon } from "./icons";
import { Skeleton } from "./skeleton";

export type ComboboxOption = {
  id: string;
  name: string;
  meta?: ReactNode;
};

export function ModelCombobox({
  models,
  value,
  onChange,
  groupLabel,
  id,
  loading = false,
  loaded = false,
  error,
  disabled = false,
  placeholder = "Search models",
  emptyMessage = "The provider returned no models for this key.",
  invalid = false,
  onRefresh,
  refreshing = false,
  onRetry,
  describedBy,
  feedback,
}: {
  models: ComboboxOption[];
  value: string;
  onChange: (modelId: string) => void;
  groupLabel: string;
  id?: string;
  loading?: boolean;
  loaded?: boolean;
  error?: string | null;
  disabled?: boolean;
  placeholder?: string;
  emptyMessage?: string;
  invalid?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  onRetry?: () => void;
  describedBy?: string;
  feedback?: { tone: "success" | "danger"; message: string } | null;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => filterModels(models, query), [models, query]);
  const selected = models.find((model) => model.id === value);
  const selectedMissing = loaded && Boolean(value) && !selected;

  return (
    <div
      className={cx(
        "overflow-hidden rounded-[14px] border bg-surface transition-colors duration-150 ease-ui",
        invalid
          ? "border-danger"
          : "border-line-strong focus-within:border-ink",
      )}
    >
      <div className="flex items-start justify-between gap-3 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold leading-[1.4] text-muted">
            Selected model
          </p>
          <p
            className={cx(
              "gk-tabular mt-0.5 truncate text-[13px] font-semibold leading-[1.45]",
              value ? "text-ink" : "font-medium text-muted",
            )}
            title={value || undefined}
          >
            {selected ? selected.name : value || "No model is selected"}
          </p>
          {selected && selected.id !== selected.name ? (
            <p className="gk-tabular truncate font-mono text-[11px] leading-[1.4] text-muted">
              {selected.id}
            </p>
          ) : null}
          {selectedMissing ? (
            <p className="mt-1 text-[12px] font-medium leading-[1.4] text-warning">
              Saved model. Not in the current list for this key.
            </p>
          ) : null}
        </div>
        {onRefresh ? (
          <Button
            variant="secondary"
            size="small"
            onClick={onRefresh}
            pending={refreshing}
            disabled={disabled || loading}
            aria-label="Refresh models from provider"
          >
            Refresh
          </Button>
        ) : null}
      </div>
      {feedback ? (
        <p
          role={feedback.tone === "danger" ? "alert" : "status"}
          className={cx(
            "border-t border-hairline px-3.5 py-2 text-[12.5px] font-medium leading-[1.5]",
            feedback.tone === "danger"
              ? "bg-danger-soft text-danger"
              : "bg-success-soft text-success",
          )}
        >
          {feedback.message}
        </p>
      ) : null}
      <div className="relative border-t border-hairline bg-plate/60">
        <SearchIcon
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className="h-10 w-full bg-transparent pl-9 pr-3.5 text-[13.5px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-muted"
        />
      </div>
      <div
        role="listbox"
        aria-label={groupLabel}
        aria-busy={loading || refreshing || undefined}
        className="gk-sheet-scroll max-h-[232px] overflow-y-auto border-t border-hairline p-1.5"
      >
        {loading ? (
          <div role="status">
            <span className="sr-only">Loading models.</span>
            <div className="flex flex-col gap-2 p-2" aria-hidden="true">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-start gap-2 px-2 py-3">
            <p className="text-[12.5px] leading-[1.5] text-danger">{error}</p>
            {onRetry ? (
              <Button
                variant="secondary"
                size="small"
                onClick={onRetry}
                pending={refreshing}
              >
                Retry
              </Button>
            ) : null}
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-2.5 py-3 text-[12.5px] leading-[1.5] text-muted">
            {models.length === 0
              ? emptyMessage
              : "No model matches this search."}
          </p>
        ) : (
          <>
            <p className="px-2.5 pb-1 pt-1.5 text-[11.5px] font-semibold leading-[1.4] text-muted">
              {groupLabel}
            </p>
            {filtered.map((model) => {
              const isSelected = model.id === value;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => onChange(model.id)}
                  className={cx(
                    "flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-left transition-colors duration-150 ease-ui hover:bg-row-hover",
                    isSelected ? "bg-mark-soft" : "",
                  )}
                >
                  <span className="min-w-0">
                    <span
                      className={cx(
                        "block truncate text-[13.5px] font-medium leading-[1.4]",
                        isSelected ? "text-accent" : "text-ink",
                      )}
                    >
                      {model.name}
                    </span>
                    <span className="gk-tabular block truncate font-mono text-[11px] leading-[1.4] text-muted">
                      {model.id}
                    </span>
                  </span>
                  {isSelected ? (
                    <CheckIcon size={15} className="shrink-0 text-accent" />
                  ) : null}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
