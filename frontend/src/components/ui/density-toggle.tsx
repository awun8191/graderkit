"use client";

import { cx } from "@/lib/format";

import type { TableDensity } from "./table-density";

export function DensityToggle({
  density,
  onChange,
  className,
}: {
  density: TableDensity;
  onChange: (next: TableDensity) => void;
  className?: string;
}) {
  const options: { value: TableDensity; label: string }[] = [
    { value: "compact", label: "Compact" },
    { value: "comfortable", label: "Comfortable" },
  ];

  return (
    <div
      role="group"
      aria-label="Table density"
      className={cx(
        "inline-flex rounded-[11px] border border-card-border bg-plate p-1",
        className,
      )}
    >
      {options.map((option) => {
        const active = density === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cx(
              "h-8 rounded-[8px] px-3 text-[12.5px] font-semibold leading-none transition-colors duration-150 ease-ui max-md:h-11",
              active
                ? "bg-surface text-ink shadow-[var(--shadow-soft)]"
                : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
