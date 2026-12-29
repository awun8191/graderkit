import { cx } from "@/lib/format";

export type RouteStop = {
  label: string;
  detail: string;
  state: "done" | "current" | "todo";
};

/**
 * The three-stop route from queue to human review.
 * Done stops are evergreen, the current stop is citron with an evergreen rim,
 * future stops are hollow on the porcelain surface.
 */
export function RouteStrip({
  stops,
  className,
  label = "Run progress",
}: {
  stops: RouteStop[];
  className?: string;
  label?: string;
}) {
  const lastReached = stops.reduce(
    (acc, stop, index) => (stop.state !== "todo" ? index : acc),
    -1,
  );
  const fillPercent =
    stops.length > 1 && lastReached > 0
      ? (lastReached / (stops.length - 1)) * 100
      : 0;

  return (
    <ol
      aria-label={label}
      className={cx("relative grid gap-3", className)}
      style={{
        gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))`,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute left-[9px] right-[9px] top-[9px] h-[3px] -translate-y-1/2 rounded-[2px] bg-route-line"
      />
      <span
        aria-hidden="true"
        className="absolute left-[9px] top-[9px] h-[3px] -translate-y-1/2 rounded-[2px] bg-accent transition-[width] duration-300 ease-ui"
        style={{ width: `calc((100% - 18px) * ${fillPercent / 100})` }}
      />
      {stops.map((stop) => (
        <li key={stop.label} className="relative min-w-0 pt-8">
          <span
            aria-hidden="true"
            className={cx(
              "absolute left-0 top-0 size-[19px] rounded-[6px] border-2",
              stop.state === "done"
                ? "border-accent bg-accent"
                : stop.state === "current"
                  ? "border-accent bg-mark"
                  : "border-card-border-hover bg-surface",
            )}
          />
          <span
            className={cx(
              "block text-[13px] font-semibold leading-[1.25] sm:text-[13.5px]",
              stop.state === "todo" ? "text-ink-soft" : "text-ink",
            )}
          >
            {stop.label}
          </span>
          <span className="mt-0.5 block truncate text-[11.5px] leading-[1.35] text-muted sm:text-[12.5px]">
            {stop.detail}
          </span>
        </li>
      ))}
    </ol>
  );
}
