"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cx } from "@/lib/format";

import { SpinnerIcon } from "./icons";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "default" | "small" | "icon" | "icon-small";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-accent text-accent-ink hover:bg-accent-deep",
  secondary:
    "border-line-strong bg-surface text-ink hover:border-ink",
  ghost:
    "border-transparent bg-transparent text-ink-soft hover:bg-ink-hover hover:text-ink",
  danger:
    "border-danger/40 bg-surface text-danger hover:border-danger hover:bg-danger-soft",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "h-10 px-4 text-[13.5px] max-md:min-h-11",
  small: "h-9 px-3.5 text-[13px] max-md:min-h-11",
  icon: "h-10 w-10 p-0 max-md:min-h-11 max-md:min-w-11",
  "icon-small": "h-9 w-9 p-0 max-md:min-h-11 max-md:min-w-11",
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
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-[12px] border text-center font-semibold leading-none whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-ui active:scale-[0.975] disabled:pointer-events-none disabled:border-hairline disabled:bg-plate disabled:text-muted",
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
