"use client";

import { cx } from "@/lib/format";

export type TabItem = { id: string; label: string };

function domId(id: string): string {
  return id === "" ? "all" : id;
}

export function Tabs({
  tabs,
  value,
  onChange,
  className,
  ariaLabel,
  controlsPanels = true,
}: {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  ariaLabel?: string;
  controlsPanels?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx(
        "gk-sheet-scroll flex items-center gap-5 overflow-x-auto border-b border-hairline",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${domId(tab.id)}`}
            aria-selected={active}
            aria-controls={
              controlsPanels ? `panel-${domId(tab.id)}` : undefined
            }
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                return;
              }
              event.preventDefault();
              const index = tabs.findIndex((item) => item.id === tab.id);
              const nextIndex =
                event.key === "ArrowRight"
                  ? (index + 1) % tabs.length
                  : (index - 1 + tabs.length) % tabs.length;
              const next = tabs[nextIndex];
              onChange(next.id);
              document.getElementById(`tab-${domId(next.id)}`)?.focus();
            }}
            className={cx(
              "-mb-px inline-flex h-11 shrink-0 items-center gap-1.5 border-b-[3px] px-0.5 text-[14px] font-semibold leading-none transition-colors duration-150 ease-ui",
              active
                ? "border-accent text-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
