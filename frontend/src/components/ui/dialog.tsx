"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cx } from "@/lib/format";

import { XIcon } from "./icons";

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  initialFocusSelector,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  initialFocusSelector?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) {
      dialog.showModal();
    }
    if (initialFocusSelector) {
      dialog
        .querySelector<HTMLElement>(initialFocusSelector)
        ?.focus({ preventScroll: true });
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [initialFocusSelector, open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className={cx(
        "gk-layer m-auto max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[520px] rounded-[24px] p-0",
        className,
      )}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-[22px] font-bold leading-[1.2] tracking-[-0.025em] text-ink"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="mt-2 text-[13.5px] leading-[1.5] text-muted"
              >
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1.5 -mt-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors duration-150 ease-ui hover:bg-ink-hover hover:text-ink max-md:size-11"
          >
            <XIcon size={17} />
          </button>
        </div>
        {children ? <div className="mt-5">{children}</div> : null}
        {footer ? (
          <div className="mt-6 flex flex-wrap items-center gap-2">{footer}</div>
        ) : null}
      </div>
    </dialog>
  );
}
