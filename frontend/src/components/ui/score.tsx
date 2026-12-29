import { cx, formatScore } from "@/lib/format";

export function Score({
  value,
  label,
  showBar = false,
  className,
}: {
  value: number | null | undefined;
  label?: string;
  showBar?: boolean;
  className?: string;
}) {
  const numeric =
    value === null || value === undefined ? null : Math.min(1, Math.max(0, value));
  return (
    <span className={cx("inline-flex flex-col gap-1.5", className)}>
      <span className="inline-flex items-baseline gap-2">
        <span className="gk-tabular text-[13.5px] font-bold leading-[1.3] text-ink">
          {formatScore(value)}
        </span>
        {label ? (
          <span className="text-[12.5px] font-medium leading-[1.3] text-ink-soft">
            {label}
          </span>
        ) : null}
      </span>
      {showBar ? (
        <span
          aria-hidden="true"
          className="block h-1.5 w-12 overflow-hidden rounded-[4px] bg-[#e8dfd2]"
        >
          <span
            className="block h-full rounded-[4px] bg-accent"
            style={{ width: `${(numeric ?? 0) * 100}%` }}
          />
        </span>
      ) : null}
    </span>
  );
}
