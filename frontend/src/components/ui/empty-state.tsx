import type { ReactNode } from "react";

import { cx } from "@/lib/format";

function EmptyArt() {
  return (
    <div aria-hidden="true" className="relative size-20 shrink-0">
      <span className="absolute left-2 top-2.5 block size-12 rotate-[-9deg] rounded-[10px] border border-card-border bg-plate" />
      <span className="absolute left-5 top-1.5 block size-12 rotate-[5deg] rounded-[10px] border border-hairline bg-surface" />
      <span className="absolute left-3.5 top-2.5 block size-12 rotate-[-1deg] rounded-[10px] border border-accent bg-surface">
        <span className="absolute left-2.5 top-4 block h-[3px] w-6 rounded-[2px] bg-gold" />
        <span className="absolute left-2.5 top-6.5 block h-[3px] w-4 rounded-[2px] bg-accent" />
      </span>
    </div>
  );
}

export function EmptyState({
  kicker,
  message,
  action,
  className,
}: {
  kicker: string;
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-start gap-4 px-5 py-9 sm:flex-row sm:items-center sm:gap-6 sm:px-7 sm:py-10",
        className,
      )}
    >
      <EmptyArt />
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
          {kicker}
        </p>
        <p className="mt-1 max-w-[52ch] text-[15px] leading-[1.55] text-ink-soft">
          {message}
        </p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}
