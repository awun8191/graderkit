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
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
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
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className={cx(
        "gk-layer inset-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-[520px] border-y-0 border-r-0 border-l border-l-card-border",
        className,
      )}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-surface px-5 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <h2 id={titleId} className="truncate text-[16px] font-semibold leading-[1.3] text-ink">
              {title}
            </h2>
            {headerExtra}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="-mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 ease-ui hover:bg-ink-hover hover:text-ink max-md:size-11"
          >
            <XIcon size={16} />
          </button>
        </div>
        <div className="gk-sheet-scroll min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
