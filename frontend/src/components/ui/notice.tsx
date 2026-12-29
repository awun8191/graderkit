import type { ReactNode } from "react";

import { cx } from "@/lib/format";

import { AlertIcon, LockIcon } from "./icons";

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
      ? "border-danger/25 bg-danger-soft"
      : tone === "accent"
        ? "border-tag-border bg-mark-soft/60"
        : "border-tag-border bg-warning-soft";

  const iconClass =
    tone === "warning"
      ? "text-warning"
      : tone === "danger"
        ? "text-danger"
        : "text-mark-ink";

  const Icon = tone === "warning" ? LockIcon : AlertIcon;

  return (
    <div
      className={cx(
        "flex flex-col gap-3 rounded-[16px] border p-4 sm:flex-row sm:items-center sm:justify-between",
        toneClass,
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cx(
            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-surface/80",
            iconClass,
          )}
        >
          <Icon size={16} />
        </span>
        <div>
          {title ? (
            <p className="text-[14px] font-semibold leading-[1.4] text-ink">
              {title}
            </p>
          ) : null}
          <div className="mt-0.5 text-[13px] leading-[1.5] text-ink-soft">
            {children}
          </div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
