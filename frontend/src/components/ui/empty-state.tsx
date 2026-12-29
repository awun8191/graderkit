import type { ReactNode } from "react";

import { cx } from "@/lib/format";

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
        "flex flex-col items-start gap-3 border border-hairline bg-surface px-6 py-12",
        className,
      )}
    >
      <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
        {kicker}
      </p>
      <p className="max-w-[52ch] text-[15px] leading-[1.6] text-ink-soft">{message}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
