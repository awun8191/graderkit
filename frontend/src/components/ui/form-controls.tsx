"use client";

import type { InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from "react";

import { cx } from "@/lib/format";

import { ChevronDownIcon } from "./icons";

const controlBase =
  "w-full rounded-lg border bg-surface text-[14px] text-ink transition-colors duration-150 ease-ui placeholder:text-muted hover:border-card-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:border-hairline disabled:bg-surface disabled:text-muted";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
  inputSize?: "default" | "small";
};

export function Input({
  invalid = false,
  inputSize = "default",
  className,
  ...props
}: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cx(
        controlBase,
        inputSize === "small" ? "h-8 px-3 text-[13px]" : "h-9 px-3 text-[14px]",
        invalid ? "border-danger" : "border-card-border",
        className,
      )}
      {...props}
    />
  );
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
  mono?: boolean;
};

export function Textarea({
  invalid = false,
  mono = false,
  className,
  rows = 4,
  ...props
}: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cx(
        controlBase,
        "min-h-10 px-3 py-2 leading-[1.5]",
        mono ? "font-mono text-[13px]" : "text-[14px]",
        invalid ? "border-danger" : "border-card-border",
        className,
      )}
      {...props}
    />
  );
}

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  invalid?: boolean;
  selectSize?: "default" | "small";
  wrapperClassName?: string;
};

export function Select({
  invalid = false,
  selectSize = "default",
  className,
  wrapperClassName,
  children,
  ...props
}: SelectProps) {
  return (
    <div className={cx("relative", wrapperClassName)}>
      <select
        aria-invalid={invalid || undefined}
        className={cx(
          controlBase,
          "appearance-none pr-8",
          selectSize === "small" ? "h-8 pl-2 text-[12px]" : "h-9 pl-3 text-[14px]",
          invalid ? "border-danger" : "border-card-border",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        size={14}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  helper?: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
};

export function Field({
  id,
  label,
  helper,
  error,
  optional = false,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium leading-[1.3] text-ink">
        {label}
        {optional ? <span className="ml-1.5 font-normal text-muted">(optional)</span> : null}
      </label>
      {helper ? (
        <p id={`${id}-helper`} className="text-[12px] leading-[1.4] text-muted">
          {helper}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[12px] leading-[1.4] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function describedBy(
  id: string,
  helper?: string,
  error?: string,
): { "aria-describedby": string | undefined } {
  if (error) {
    return { "aria-describedby": `${id}-error` };
  }
  if (helper) {
    return { "aria-describedby": `${id}-helper` };
  }
  return { "aria-describedby": undefined };
}
