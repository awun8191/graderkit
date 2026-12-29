"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="border-b border-hairline pb-6">
        <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-danger">
          Error
        </p>
        <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
          This page did not load.
        </h1>
      </div>
      <div
        role="alert"
        className="flex flex-col gap-3 border border-danger bg-danger-soft p-4"
      >
        <p className="text-[14px] font-medium leading-[1.45] text-danger">
          The page hit an unexpected error. Reload the page or return to the dashboard.
        </p>
        <p className="text-[13px] leading-[1.5] text-ink-soft">
          {error.message ? error.message : "No error message was provided."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-card-border bg-surface px-4 font-mono text-[12px] uppercase tracking-[0.12em] text-ink transition-colors duration-150 ease-ui hover:border-card-border-hover"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
