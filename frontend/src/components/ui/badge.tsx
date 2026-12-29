import { cx } from "@/lib/format";

import { labelForJudgmentStatus, labelForRunStatus } from "@/lib/format";

export type BadgeTone = "muted" | "accent" | "success" | "warning" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  muted: "border-muted bg-row-hover text-muted",
  accent: "border-accent bg-tag-bg text-accent-deep",
  success: "border-success bg-success-soft text-success",
  warning: "border-warning bg-warning-soft text-warning",
  danger: "border-danger bg-danger-soft text-danger",
};

export function Badge({
  tone = "muted",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase leading-[1.4] tracking-[0.08em]",
        toneClasses[tone],
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 bg-current" />
      {children}
    </span>
  );
}

const runTones: Record<string, BadgeTone> = {
  pending: "muted",
  running: "accent",
  completed: "success",
  failed: "danger",
  cancelled: "muted",
  interrupted: "warning",
};

const judgmentTones: Record<string, BadgeTone> = {
  pending: "muted",
  completed: "success",
  failed: "danger",
  skipped: "warning",
};

export function RunStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <Badge tone={runTones[status] ?? "muted"} className={className}>
      {labelForRunStatus(status)}
    </Badge>
  );
}

export function JudgmentStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <Badge tone={judgmentTones[status] ?? "muted"} className={className}>
      {labelForJudgmentStatus(status)}
    </Badge>
  );
}
