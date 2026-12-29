"use client";

import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

import { cx } from "@/lib/format";

import { ChevronDownIcon } from "./icons";

const controlBase =
  "w-full rounded-[12px] border bg-surface text-[14px] text-ink transition-[border-color,box-shadow] duration-150 ease-ui placeholder:text-muted hover:border-card-border-hover disabled:cursor-not-allowed disabled:border-hairline disabled:bg-plate disabled:text-muted aria-[invalid=true]:border-danger";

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
        inputSize === "small" ? "h-9 px-3 text-[13.5px]" : "h-10 px-3.5",
        invalid ? "border-danger" : "border-line-strong",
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
        "min-h-10 px-3.5 py-2.5 leading-[1.55]",
        mono ? "bg-plate font-mono text-[12.5px] leading-[1.6]" : "text-[14px]",
        invalid ? "border-danger" : "border-line-strong",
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
          "cursor-pointer appearance-none pr-9",
          selectSize === "small" ? "h-9 pl-3 text-[13px]" : "h-10 pl-3.5 text-[14px]",
          invalid ? "border-danger" : "border-line-strong",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        size={15}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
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
      <label
        htmlFor={id}
        className="text-[13px] font-semibold leading-[1.35] text-ink"
      >
        {label}
        {optional ? (
          <span className="ml-1.5 font-medium text-muted">(optional)</span>
        ) : null}
      </label>
      {helper ? (
        <p id={`${id}-helper`} className="text-[12.5px] leading-[1.45] text-muted">
          {helper}
        </p>
      ) : null}
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[12.5px] font-medium leading-[1.45] text-danger"
        >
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

export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger"
    >
      {children}
    </p>
  );
}
