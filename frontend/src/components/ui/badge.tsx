import { cx, labelForJudgmentStatus, labelForRunStatus } from "@/lib/format";

export type BadgeTone = "muted" | "accent" | "success" | "warning" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  muted: "text-muted",
  accent: "text-mark-ink",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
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
        "inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold leading-[1.35]",
        toneClasses[tone],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-[2.5px] bg-current"
      />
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
