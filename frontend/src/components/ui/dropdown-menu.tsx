"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cx } from "@/lib/format";

import { buttonClasses } from "./button";

export type MenuItem = {
  id?: string;
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
};

export function DropdownMenu({
  label,
  trigger,
  items,
  align = "end",
  placement = "bottom",
  buttonSize = "icon-small",
  buttonVariant = "ghost",
  triggerClassName,
}: {
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  placement?: "bottom" | "top";
  buttonSize?: "icon" | "icon-small" | "small" | "default";
  buttonVariant?: "ghost" | "secondary" | "primary" | "danger";
  triggerClassName?: string;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  function show() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const width = 176;
    const rawLeft = align === "end" ? rect.right - width : rect.left;
    const left = Math.min(window.innerWidth - width - 8, Math.max(8, rawLeft));
    const estimatedHeight = Math.min(items.length, 6) * 32 + 12;
    const top =
      placement === "top"
        ? Math.max(8, rect.top - estimatedHeight - 4)
        : rect.bottom + 4;
    setPosition({ top, left });
    setOpen(true);
  }

  function hide() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      hide();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        hide();
        buttonRef.current?.focus();
      }
    }
    function onViewportChange() {
      hide();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const first = menuRef.current?.querySelector<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled])',
      );
      first?.focus();
    }
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? hide() : show())}
        className={buttonClasses({
          variant: buttonVariant,
          size: buttonSize,
          className: triggerClassName ?? "text-muted hover:text-ink",
        })}
      >
        {trigger}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={label}
              style={{ top: position.top, left: position.left }}
              className="fixed z-[80] w-44 rounded-lg border border-card-border bg-surface p-1"
            >
              {items.map((item, index) => (
                <button
                  key={item.id ?? item.label ?? index}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    hide();
                    item.onSelect();
                  }}
                  className={cx(
                    "flex h-8 w-full items-center rounded-lg px-2 text-left text-[13px] leading-none transition-colors duration-150 ease-ui hover:bg-row-hover disabled:pointer-events-none disabled:text-muted",
                    item.danger ? "text-danger" : "text-ink",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
