import type { ReactNode } from "react";

import { cx } from "@/lib/format";

import { ChevronDownIcon } from "./icons";

export function Collapsible({
  title,
  children,
  defaultOpen = false,
  className,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  return (
    <details
      open={defaultOpen}
      className={cx("group rounded-lg border border-hairline bg-surface", className)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted transition-colors duration-150 ease-ui hover:text-ink [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDownIcon
          size={14}
          className="shrink-0 transition-transform duration-150 ease-ui group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-hairline">{children}</div>
    </details>
  );
}

export function RawOutputBlock({ text }: { text: string | null | undefined }) {
  return (
    <Collapsible title="Raw output">
      <pre className="gk-sheet-scroll max-h-72 overflow-auto whitespace-pre-wrap break-words bg-plate p-3 font-mono text-[12px] leading-[1.5] text-ink">
        {text && text.length > 0 ? text : "No raw output is stored for this judgment."}
      </pre>
    </Collapsible>
  );
}
