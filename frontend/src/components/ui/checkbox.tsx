import type { InputHTMLAttributes } from "react";

import { cx } from "@/lib/format";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
};

export function Checkbox({ label, className, id, ...props }: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={cx(
        "inline-flex items-center gap-2 text-[13px] leading-[1.4] text-ink",
        props.disabled ? "cursor-not-allowed text-muted" : "cursor-pointer",
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="size-4 shrink-0 cursor-[inherit] accent-accent"
        {...props}
      />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
