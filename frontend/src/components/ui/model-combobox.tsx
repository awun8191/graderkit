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
  const selectedMissing =
    loaded &&
    models.length > 0 &&
    Boolean(value) &&
    !models.some((model) => model.id === value);

  return (
    <div
      className={cx(
        "rounded-lg border bg-surface",
        invalid ? "border-danger" : "border-card-border",
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-hairline px-3 py-2">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
            Selected
          </p>
          <p className="gk-tabular mt-1 truncate font-mono text-[12px] leading-[1.4] text-ink">
            {value || "No model is selected"}
          </p>
          {selectedMissing ? (
            <p className="mt-1 text-[11px] leading-[1.4] text-warning">
              Not in the current list for this key.
            </p>
          ) : null}
        </div>
        {onRefresh ? (
          <Button
            variant="ghost"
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
            "border-b border-hairline px-3 py-2 text-[12px] leading-[1.5]",
            feedback.tone === "danger"
              ? "bg-danger-soft text-danger"
              : "bg-plate text-success",
          )}
        >
          {feedback.message}
        </p>
      ) : null}
      <div className="relative border-b border-hairline">
        <SearchIcon
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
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
          className="h-9 w-full bg-transparent pl-9 pr-3 text-[13px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent disabled:text-muted"
        />
      </div>
      <div
        role="listbox"
        aria-label={groupLabel}
        aria-busy={loading || refreshing || undefined}
        className="gk-sheet-scroll max-h-[220px] overflow-y-auto p-1"
      >
        {loading ? (
          <div role="status">
            <span className="sr-only">Loading models.</span>
            <div className="flex flex-col gap-2 p-2" aria-hidden="true">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 px-2 py-3"
          >
            <p className="text-[12px] leading-[1.5] text-danger">{error}</p>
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
          <p className="px-2 py-3 text-[12px] leading-[1.5] text-muted">
            {models.length === 0 ? emptyMessage : "No model matches this search."}
          </p>
        ) : (
          <>
            <p className="px-2 py-1.5 font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
              {groupLabel}
            </p>
            {filtered.map((model) => {
              const selected = model.id === value;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onChange(model.id)}
                  className={cx(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 ease-ui hover:bg-row-hover",
                    selected ? "bg-tag-bg" : "",
                  )}
                >
                  <span className="min-w-0">
                    <span
                      className={cx(
                        "block truncate text-[13px] leading-[1.4]",
                        selected ? "text-accent-deep" : "text-ink",
                      )}
                    >
                      {model.name}
                    </span>
                    <span className="gk-tabular block truncate font-mono text-[11px] leading-[1.4] text-muted">
                      {model.id}
                    </span>
                  </span>
                  {selected ? (
                    <CheckIcon size={14} className="shrink-0 text-accent" />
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
