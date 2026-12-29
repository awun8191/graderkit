"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";

import { MenuIcon } from "@/components/ui/icons";
import { padNumber } from "@/lib/format";

import { Wordmark } from "./wordmark";

export function buildBreadcrumbs(pathname: string): string[] {
  if (pathname === "/") {
    return ["Dashboard"];
  }
  if (pathname.startsWith("/settings/providers")) {
    return ["Settings", "Providers"];
  }
  const projectMatch = /^\/projects\/(\d+)(?:\/(.*))?$/.exec(pathname);
  if (projectMatch) {
    const projectId = padNumber(projectMatch[1], 2);
    const rest = (projectMatch[2] ?? "").split("/").filter(Boolean);
    const crumbs = ["Project", projectId];
    if (rest.length === 0) {
      return crumbs;
    }
    const section = rest[0];
    if (section === "data") {
      crumbs.push("Data");
      if (rest[1] === "import") {
        crumbs.push("Import");
      }
      return crumbs;
    }
    if (section === "evaluators") {
      crumbs.push("Evaluators");
      if (rest[1]) {
        crumbs.push(padNumber(rest[1], 2));
      }
      return crumbs;
    }
    if (section === "runs") {
      if (rest[1]) {
        crumbs.push("Run", rest[1]);
      } else {
        crumbs.push("Runs");
      }
      return crumbs;
    }
    return [...crumbs, ...rest.map((part) => part.replace(/-/g, " "))];
  }
  if (pathname.startsWith("/projects")) {
    return ["Projects"];
  }
  return pathname
    .split("/")
    .filter(Boolean)
    .map((part) => part.replace(/-/g, " "));
}

export function Topbar({
  action,
  onOpenMenu,
}: {
  action: ReactNode;
  onOpenMenu: () => void;
}) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumbs(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-hairline bg-surface px-4 md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="md:hidden">
          <Wordmark />
        </Link>
        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-2 whitespace-nowrap font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted md:flex"
        >
          {crumbs.map((crumb, index) => (
            <Fragment key={`${crumb}-${index}`}>
              {index > 0 ? <span aria-hidden="true">/</span> : null}
              <span
                aria-current={index === crumbs.length - 1 ? "page" : undefined}
                className={index === crumbs.length - 1 ? "text-ink" : undefined}
              >
                {crumb}
              </span>
            </Fragment>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden lg:flex lg:items-center lg:gap-2">{action}</div>
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          className="inline-flex size-11 items-center justify-center rounded-lg border border-card-border text-ink transition-colors duration-150 ease-ui hover:border-card-border-hover md:hidden"
        >
          <MenuIcon size={18} />
        </button>
      </div>
    </header>
  );
}

export function TopbarFallback() {
  return (
    <header
      aria-hidden="true"
      className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-hairline bg-surface px-4 md:px-8"
    >
      <div className="hidden h-3 w-40 bg-plate md:block" />
    </header>
  );
}
