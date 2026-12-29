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
        "flex flex-col gap-3 rounded-[16px] border border-danger/25 bg-danger-soft p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-surface/80 text-danger"
        >
          <AlertIcon size={17} />
        </span>
        <div>
          <p className="text-[14px] font-semibold leading-[1.4] text-danger">
            {message}
          </p>
          {nextStep ? (
            <p className="mt-1 text-[13px] leading-[1.5] text-ink-soft">
              {nextStep}
            </p>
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
