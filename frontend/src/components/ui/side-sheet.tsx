"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cx } from "@/lib/format";

import { XIcon } from "./icons";

export function SideSheet({
  open,
  onClose,
  title,
  headerExtra,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
    return () => {
      if (dialog.open) {
        dialog.close();
      }
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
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
        "gk-layer inset-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-[540px] border-y-0 border-r-0 border-l border-l-hairline sm:rounded-l-[26px]",
        className,
      )}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-surface px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <h2
              id={titleId}
              className="truncate text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-ink"
            >
              {title}
            </h2>
            {headerExtra}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="-mr-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors duration-150 ease-ui hover:bg-ink-hover hover:text-ink max-md:size-11"
          >
            <XIcon size={17} />
          </button>
        </div>
        <div className="gk-sheet-scroll min-h-0 flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </dialog>
  );
}
