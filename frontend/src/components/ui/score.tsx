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
  const numeric = value === null || value === undefined ? null : Math.min(1, Math.max(0, value));
  return (
    <span className={cx("inline-flex flex-col gap-1", className)}>
      <span className="inline-flex items-baseline gap-2">
        <span className="gk-tabular font-mono text-[13px] leading-[1.4] text-ink">
          {formatScore(value)}
        </span>
        {label ? (
          <span className="text-[13px] leading-[1.4] text-ink-soft">{label}</span>
        ) : null}
      </span>
      {showBar ? (
        <span aria-hidden="true" className="block h-1 w-14 bg-hairline">
          <span
            className="block h-full bg-accent"
            style={{ width: `${(numeric ?? 0) * 100}%` }}
          />
        </span>
      ) : null}
    </span>
  );
}
