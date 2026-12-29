import { cx } from "@/lib/format";

export function ProgressBar({
  value,
  className,
  label,
}: {
  value: number;
  className?: string;
  label?: string;
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cx("h-1.5 w-full overflow-hidden rounded-[4px] bg-[#e8dfd2]", className)}
    >
      <div
        className="h-full rounded-[4px] bg-accent transition-[width] duration-200 ease-ui"
        style={{ width: `${clamped * 100}%` }}
      />
    </div>
  );
}

export function RunProgress({
  completed,
  failed,
  total,
  className,
}: {
  completed: number;
  failed: number;
  total: number;
  className?: string;
}) {
  const scored = completed + failed;
  const value = total > 0 ? scored / total : 0;
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <ProgressBar value={value} label="Run progress" />
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] font-medium leading-[1.4] text-muted"
      >
        <span className="gk-tabular text-ink">
          {scored} of {total} scored
        </span>
        {failed > 0 ? <span className="text-danger">{failed} failed</span> : null}
        {scored < total ? <span>{total - scored} pending</span> : null}
      </div>
    </div>
  );
}
