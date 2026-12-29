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
    <div className="flex flex-col gap-8">
      <div className="border-b border-hairline pb-6">
        <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
          {kicker}
        </p>
        <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
          {title}
        </h1>
        <p className="mt-2 max-w-[68ch] text-[15px] leading-[1.6] text-ink-soft">
          {description}
        </p>
      </div>
      <div>
        <Link href={href} className={buttonClasses({ variant: "primary" })}>
          {linkLabel}
        </Link>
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
  kicker: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="border-b border-hairline pb-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
            {kicker}
          </p>
          <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-[68ch] text-[15px] leading-[1.6] text-ink-soft">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2 lg:hidden">{actions}</div>
        ) : null}
      </div>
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
      <div>
        {kicker ? (
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
            {kicker}
          </p>
        ) : null}
        <h2 id={id} className="mt-1 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-[68ch] text-[14px] leading-[1.55] text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading page">
      <div className="border-b border-hairline pb-6">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-4 h-8 w-64" />
        <Skeleton className="mt-4 h-3 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 border border-hairline p-5">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}
