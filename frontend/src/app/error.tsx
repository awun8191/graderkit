"use client";

import Link from "next/link";

import { Button, buttonClasses } from "@/components/ui/button";
import { AlertIcon } from "@/components/ui/icons";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-[12.5px] font-semibold leading-[1.4] text-danger">
          Something went wrong
        </p>
        <h1 className="mt-1.5 text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[42px]">
          This page did not load.
        </h1>
      </div>
      <div
        role="alert"
        className="gk-panel flex flex-col gap-4 border-danger/25 bg-danger-soft p-5 sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-surface/80 text-danger"
          >
            <AlertIcon size={18} />
          </span>
          <div>
            <p className="text-[14.5px] font-semibold leading-[1.45] text-danger">
              The page hit an unexpected error. Reload it or go back to the overview.
            </p>
            <p className="mt-1.5 text-[13px] leading-[1.5] text-ink-soft">
              {error.message ? error.message : "No error message was provided."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  );
}
