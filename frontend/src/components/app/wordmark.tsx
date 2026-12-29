import Link from "next/link";

import { cx } from "@/lib/format";

export function BrandMark({
  className,
  tone = "mark",
}: {
  className?: string;
  tone?: "mark" | "accent";
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid size-8 shrink-0 place-items-center rounded-[10px]",
        tone === "mark" ? "bg-mark text-shell" : "bg-accent text-mark-soft",
        className,
      )}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path
          d="M9 3.5v11M3.5 9h11"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="9" cy="9" r="2" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Wordmark({
  onClick,
  tone = "shell",
  compact = false,
}: {
  onClick?: () => void;
  tone?: "shell" | "ink";
  compact?: boolean;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={cx(
        "inline-flex items-center gap-2.5 rounded-[10px] font-extrabold leading-none tracking-[-0.035em]",
        compact ? "text-[20px]" : "text-[22px]",
        tone === "shell" ? "text-shell-ink" : "text-ink",
      )}
    >
      <BrandMark
        tone={tone === "shell" ? "mark" : "accent"}
        className={compact ? "size-7 rounded-[9px]" : undefined}
      />
      <span>graderkit</span>
    </Link>
  );
}
