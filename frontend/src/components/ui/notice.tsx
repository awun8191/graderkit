import type { ReactNode } from "react";

import { cx } from "@/lib/format";

import { LockIcon } from "./icons";

export function Notice({
  tone = "warning",
  title,
  children,
  action,
  className,
}: {
  tone?: "warning" | "accent" | "danger";
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const toneClass =
    tone === "danger"
      ? "border-danger bg-danger-soft"
      : tone === "accent"
        ? "border-tag-border bg-plate"
        : "border-warning bg-warning-soft";

  return (
    <div
      className={cx(
        "flex flex-col gap-3 border p-4 sm:flex-row sm:items-center sm:justify-between",
        toneClass,
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <LockIcon
          size={16}
          className={cx(
            "mt-0.5 shrink-0",
            tone === "warning" ? "text-warning" : tone === "danger" ? "text-danger" : "text-accent",
          )}
        />
        <div>
          {title ? (
            <p className="text-[14px] font-medium leading-[1.45] text-ink">{title}</p>
          ) : null}
          <div className="text-[13px] leading-[1.5] text-ink-soft">{children}</div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
