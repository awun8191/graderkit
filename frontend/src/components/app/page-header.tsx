import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function MissingResource({
  kicker,
  title,
  description,
  href,
  linkLabel,
}: {
  kicker: string;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="gk-panel p-6 sm:p-8">
        <p className="text-[12.5px] font-semibold text-muted">{kicker}</p>
        <h1 className="mt-2 text-[32px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[40px]">
          {title}
        </h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.55] text-muted">
          {description}
        </p>
        <div className="mt-6">
          <Link href={href} className={buttonClasses({ variant: "primary" })}>
            {linkLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-7">
      <div className="min-w-0">
        {kicker ? (
          <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
            {kicker}
          </p>
        ) : null}
        <h1 className="mt-1.5 text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[42px] md:leading-[1.05]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-[1.5] text-muted md:mt-3 md:text-[15.5px]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 lg:hidden">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export function SectionHeading({
  kicker,
  title,
  description,
  action,
  id,
}: {
  kicker?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {kicker ? (
          <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
            {kicker}
          </p>
        ) : null}
        <h2
          id={id}
          className="mt-0.5 text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-ink"
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-[64ch] text-[13.5px] leading-[1.5] text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="flex shrink-0 items-center gap-2">{action}</div>
      ) : null}
    </div>
  );
}

export function PageLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div>
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-4 h-10 w-64 max-w-full" />
        <Skeleton className="mt-4 h-3 w-full max-w-md" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="gk-panel flex flex-col gap-4 p-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="mt-4 h-2 w-full" />
          <div className="mt-4 flex gap-6">
            <Skeleton className="h-9 w-16" />
            <Skeleton className="h-9 w-16" />
            <Skeleton className="h-9 w-16" />
          </div>
        </div>
        <div className="gk-panel flex flex-col gap-4 p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
      <div className="gk-panel flex flex-col gap-3 p-6">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}
