"use client";

import { cx } from "@/lib/format";

import { Button } from "./button";
import { AlertIcon } from "./icons";

export function ErrorState({
  message,
  nextStep,
  onRetry,
  retryLabel = "Retry",
  className,
}: {
  message: string;
  nextStep?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cx(
        "flex flex-col gap-3 border border-danger bg-danger-soft p-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertIcon size={16} className="mt-0.5 shrink-0 text-danger" />
        <div>
          <p className="text-[14px] font-medium leading-[1.45] text-danger">{message}</p>
          {nextStep ? (
            <p className="mt-1 text-[13px] leading-[1.5] text-ink-soft">{nextStep}</p>
          ) : null}
        </div>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="small" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
