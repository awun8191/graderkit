"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cx } from "@/lib/format";

import { SpinnerIcon } from "./icons";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "default" | "small" | "icon" | "icon-small";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-accent bg-accent text-canvas hover:border-accent-bright hover:bg-accent-bright",
  secondary:
    "border-card-border bg-surface text-ink hover:border-card-border-hover",
  ghost:
    "border-transparent bg-transparent text-ink-soft hover:bg-ink-hover hover:text-ink",
  danger:
    "border-danger bg-surface text-danger hover:bg-danger-soft",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "h-9 px-4 text-[12px] max-md:min-h-11",
  small: "h-8 px-3 text-[12px] max-md:min-h-11",
  icon: "h-9 w-9 p-0 max-md:min-h-11 max-md:min-w-11",
  "icon-small": "h-8 w-8 p-0 max-md:min-h-11 max-md:min-w-11",
};

export function buttonClasses({
  variant = "secondary",
  size = "default",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cx(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border font-mono text-[12px] font-normal uppercase leading-none tracking-[0.12em] transition-colors duration-150 ease-ui active:scale-[0.97] disabled:pointer-events-none disabled:border-hairline disabled:bg-surface disabled:text-muted",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pending?: boolean;
  children?: ReactNode;
};

export function Button({
  variant = "secondary",
  size = "default",
  pending = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending ? <SpinnerIcon size={14} /> : null}
      {children}
    </button>
  );
}
