"use client";

import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="gk-panel flex flex-col items-start gap-4 p-6 sm:p-10">
      <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
        Page not found
      </p>
      <h1 className="text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[42px]">
        This page does not exist.
      </h1>
      <p className="max-w-[56ch] text-[15px] leading-[1.55] text-muted">
        Check the address, or return to the workspace overview to find your
        projects.
      </p>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <Link href="/" className={buttonClasses({ variant: "primary" })}>
          Back to overview
        </Link>
        <Link href="/projects" className={buttonClasses({ variant: "secondary" })}>
          View projects
        </Link>
      </div>
    </div>
  );
}
