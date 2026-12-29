"use client";

import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";

import { MenuIcon } from "@/components/ui/icons";
import { padNumber } from "@/lib/format";

import { Wordmark } from "./wordmark";

export function buildBreadcrumbs(pathname: string): string[] {
  if (pathname === "/") {
    return ["Workspace", "Overview"];
  }
  if (pathname.startsWith("/settings/providers")) {
    return ["Workspace", "Providers"];
  }
  const projectMatch = /^\/projects\/(\d+)(?:\/(.*))?$/.exec(pathname);
  if (projectMatch) {
    const projectId = padNumber(projectMatch[1], 2);
    const rest = (projectMatch[2] ?? "").split("/").filter(Boolean);
    const crumbs = ["Workspace", `Project ${projectId}`];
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
        crumbs.push("Runs", `Run ${rest[1]}`);
      } else {
        crumbs.push("Runs");
      }
      return crumbs;
    }
    return [...crumbs, ...rest.map((part) => part.replace(/-/g, " "))];
  }
  if (pathname.startsWith("/projects")) {
    return ["Workspace", "Projects"];
  }
  return [
    "Workspace",
    ...pathname
      .split("/")
      .filter(Boolean)
      .map((part) => part.replace(/-/g, " ")),
  ];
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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-hairline bg-canvas/95 px-4 backdrop-blur-sm md:px-9">
      <div className="flex min-w-0 items-center gap-3">
        <span className="md:hidden">
          <Wordmark tone="ink" compact />
        </span>
        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] leading-[1.4] text-muted md:flex"
        >
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <Fragment key={`${crumb}-${index}`}>
                {index > 0 ? (
                  <span aria-hidden="true" className="text-card-border-hover">
                    /
                  </span>
                ) : null}
                <span
                  aria-current={last ? "page" : undefined}
                  className={last ? "font-semibold text-ink" : undefined}
                >
                  {crumb}
                </span>
              </Fragment>
            );
          })}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-2 lg:flex">{action}</div>
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          className="inline-flex size-11 items-center justify-center rounded-[12px] border border-line-strong bg-surface text-ink transition-colors duration-150 ease-ui hover:border-ink md:hidden"
        >
          <MenuIcon size={19} />
        </button>
      </div>
    </header>
  );
}

export function TopbarFallback() {
  return (
    <header
      aria-hidden="true"
      className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-hairline bg-canvas px-4 md:px-9"
    >
      <div className="hidden h-3 w-44 rounded-[6px] bg-[#eae3d7] md:block" />
    </header>
  );
}
