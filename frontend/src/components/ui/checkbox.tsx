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
        "inline-flex items-start gap-2.5 text-[13.5px] leading-[1.4] text-ink",
        props.disabled ? "cursor-not-allowed text-muted" : "cursor-pointer",
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 cursor-[inherit] rounded-[4px] accent-accent"
        {...props}
      />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
