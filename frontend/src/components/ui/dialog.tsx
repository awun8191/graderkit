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
    if (!dialog.open) {
      dialog.showModal();
    }
    if (initialFocusSelector) {
      dialog.querySelector<HTMLElement>(initialFocusSelector)?.focus({
        preventScroll: true,
      });
    }
    return () => {
      if (dialog.open) {
        dialog.close();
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
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className={cx(
        "gk-layer m-auto w-[calc(100vw-32px)] max-w-[480px] rounded-lg p-0",
        className,
      )}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-2 text-[13px] leading-[1.5] text-ink-soft">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 ease-ui hover:bg-ink-hover hover:text-ink max-md:size-11"
          >
            <XIcon size={16} />
          </button>
        </div>
        {children ? <div className="mt-5">{children}</div> : null}
        {footer ? <div className="mt-6 flex flex-wrap items-center gap-2">{footer}</div> : null}
      </div>
    </dialog>
  );
}
