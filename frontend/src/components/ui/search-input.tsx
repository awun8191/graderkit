"use client";

import { cx } from "@/lib/format";

import { SearchIcon } from "./icons";

export function SearchInput({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={cx("relative", className)}>
      <SearchIcon
        size={15}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="h-10 w-full rounded-[12px] border border-line-strong bg-surface pl-9 pr-3.5 text-[13.5px] text-ink transition-colors duration-150 ease-ui placeholder:text-muted hover:border-card-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      />
    </div>
  );
}
