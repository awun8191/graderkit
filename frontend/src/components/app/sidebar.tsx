"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  DatabaseIcon,
  FlaskIcon,
  FolderIcon,
  HomeIcon,
  KeyIcon,
  LockIcon,
  PlayIcon,
  UnlockIcon,
  XIcon,
} from "@/components/ui/icons";
import { useDatasets } from "@/features/datasets/queries";
import { useEvaluators } from "@/features/evaluators/queries";
import { useProject } from "@/features/projects/queries";
import { useRuns } from "@/features/runs/queries";
import { useVault } from "@/features/vault/vault-context";
import { cx, formatNumber, padNumber } from "@/lib/format";
import {
  isProjectsRoute,
  isProvidersRoute,
  projectIdFromRoute,
} from "@/lib/routes";

import { Wordmark } from "./wordmark";

type Tone = "shell" | "surface";

const navBase =
  "flex h-[42px] items-center gap-2.5 rounded-[12px] px-3 text-[14px] font-medium leading-none transition-colors duration-150 ease-ui max-md:min-h-11";

function itemClass(active: boolean, tone: Tone): string {
  if (tone === "shell") {
    return cx(
      navBase,
      active
        ? "bg-shell-active text-shell-ink [&_svg]:text-mark"
        : "text-shell-muted hover:bg-shell-hover hover:text-shell-ink",
    );
  }
  return cx(
    navBase,
    active
      ? "bg-mark-soft text-accent [&_svg]:text-accent"
      : "text-ink-soft hover:bg-row-hover hover:text-ink",
  );
}

function VaultBlock({ tone, onDone }: { tone: Tone; onDone?: () => void }) {
  const vault = useVault();
  const loading = vault.isLoading;
  const errored = vault.isError && !vault.status;
  const initialized = vault.status?.initialized === true;
  const unlocked = initialized && vault.status?.unlocked === true;

  const label = loading
    ? "Checking"
    : errored
      ? "Status unavailable"
      : !initialized
        ? "Not set up"
        : unlocked
          ? "Unlocked"
          : "Locked";

  const actionLabel = loading
    ? undefined
    : errored
      ? "Retry vault status"
      : !initialized
        ? "Set up the vault"
        : unlocked
          ? "Lock vault"
          : "Unlock the vault";

  function handleAction() {
    if (loading) {
      return;
    }
    if (errored) {
      vault.refetch();
      return;
    }
    if (!initialized) {
      vault.openSetup();
    } else if (unlocked) {
      vault.lock();
    } else {
      vault.openUnlock();
    }
    onDone?.();
  }

  const dark = tone === "shell";

  return (
    <div
      className={cx(
        "mt-auto px-2.5 pt-4",
        dark ? "border-t border-shell-line" : "border-t border-hairline",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cx(
            "grid size-8 shrink-0 place-items-center rounded-[10px]",
            dark ? "text-mark" : "bg-shell text-mark",
          )}
        >
          {unlocked ? <UnlockIcon size={17} /> : <LockIcon size={17} />}
        </span>
        <div className="min-w-0">
          <p
            className={cx(
              "text-[13.5px] font-semibold leading-[1.3]",
              dark ? "text-shell-ink" : "text-ink",
            )}
          >
            Vault {label.toLowerCase()}
          </p>
          <p
            className={cx(
              "text-[12px] leading-[1.35]",
              dark ? "text-shell-muted" : "text-muted",
            )}
          >
            {errored
              ? "The API did not answer."
              : unlocked
                ? "Keys stay on this machine and lock on demand."
                : initialized
                  ? "Enter your passphrase to load keys."
                  : "One passphrase protects every key."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        {errored ? (
          <button
            type="button"
            onClick={handleAction}
            aria-label="Retry vault status"
            className={cx(
              "inline-flex min-h-9 items-center rounded-[10px] px-2.5 text-[12.5px] font-semibold transition-colors duration-150 ease-ui",
              dark
                ? "bg-shell-active text-shell-ink hover:bg-shell-hover"
                : "bg-plate text-ink hover:bg-row-hover",
            )}
          >
            Retry
          </button>
        ) : actionLabel ? (
          <button
            type="button"
            onClick={handleAction}
            disabled={loading}
            aria-busy={loading || undefined}
            aria-label={actionLabel}
            className={cx(
              "inline-flex min-h-9 items-center rounded-[10px] px-2.5 text-[12.5px] font-semibold transition-colors duration-150 ease-ui disabled:opacity-60 max-md:min-h-11",
              dark
                ? "bg-mark text-shell hover:bg-mark/90"
                : "bg-accent text-accent-ink hover:bg-accent-deep",
            )}
          >
            {actionLabel}
          </button>
        ) : (
          <span />
        )}
        <Link
          href="/settings/providers"
          onClick={undefined}
          className={cx(
            "inline-flex min-h-9 items-center rounded-[10px] px-1.5 text-[12.5px] font-semibold underline-offset-4 hover:underline max-md:min-h-11",
            dark ? "text-shell-ink" : "text-accent",
          )}
        >
          Providers
        </Link>
      </div>
    </div>
  );
}

function ProjectBlock({
  pathname,
  projectId,
  tone,
  onNavigate,
}: {
  pathname: string;
  projectId: number;
  tone: Tone;
  onNavigate?: () => void;
}) {
  const projectQuery = useProject(projectId);
  const datasetsQuery = useDatasets(projectId);
  const evaluatorsQuery = useEvaluators(projectId);
  const runsQuery = useRuns(projectId);

  const project = projectQuery.data;
  const base = `/projects/${projectId}`;
  const datasets = datasetsQuery.data ?? [];
  const caseCount = datasets.reduce((sum, dataset) => sum + dataset.case_count, 0);
  const runCount = runsQuery.data?.length ?? 0;
  const evaluatorCount = evaluatorsQuery.data?.length ?? 0;

  const glyph =
    project?.name.trim().slice(0, 1).toUpperCase() ?? padNumber(projectId).slice(0, 1);
  const dark = tone === "shell";

  const projectNav = [
    { href: base, label: "Overview", icon: HomeIcon, active: pathname === base },
    {
      href: `${base}/runs`,
      label: "Runs",
      icon: PlayIcon,
      active: pathname.startsWith(`${base}/runs`),
      count: runsQuery.data ? runCount : undefined,
    },
    {
      href: `${base}/data`,
      label: "Data",
      icon: DatabaseIcon,
      active: pathname.startsWith(`${base}/data`),
      count: datasetsQuery.data ? caseCount : undefined,
    },
    {
      href: `${base}/evaluators`,
      label: "Evaluators",
      icon: FlaskIcon,
      active: pathname.startsWith(`${base}/evaluators`),
      count: evaluatorsQuery.data ? evaluatorCount : undefined,
    },
  ];

  return (
    <div
      className={cx(
        "mt-5 pt-4",
        dark ? "border-t border-shell-line" : "mt-4 border-t border-hairline",
      )}
    >
      <div className="flex items-center gap-2.5 px-2 pb-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-mark text-[15px] font-bold text-shell"
        >
          {glyph}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cx(
              "truncate text-[13px] font-semibold leading-[1.25]",
              dark ? "text-shell-ink" : "text-ink",
            )}
          >
            {project?.name ?? `Project ${padNumber(projectId)}`}
          </p>
          <p
            className={cx(
              "mt-0.5 truncate text-[11.5px] leading-[1.3]",
              dark ? "text-shell-muted" : "text-muted",
            )}
          >
            {datasetsQuery.data
              ? `${formatNumber(caseCount)} cases · ${formatNumber(runCount)} runs`
              : project?.description || `Project ${padNumber(projectId)}`}
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-0.5">
        {projectNav.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={item.active ? "page" : undefined}
                className={itemClass(item.active, tone)}
              >
                <Icon size={17} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.count !== undefined ? (
                  <span
                    className={cx(
                      "gk-tabular text-[11.5px] font-medium",
                      dark ? "text-shell-muted" : "text-muted",
                    )}
                  >
                    {formatNumber(item.count)}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarContent({
  pathname,
  onNavigate,
  tone = "shell",
  showBrand = true,
}: {
  pathname: string;
  onNavigate?: () => void;
  tone?: Tone;
  showBrand?: boolean;
}) {
  const projectId = projectIdFromRoute(pathname);

  const primary = [
    {
      href: "/",
      label: "Overview",
      icon: HomeIcon,
      active: pathname === "/",
    },
    {
      href: "/projects",
      label: "Projects",
      icon: FolderIcon,
      active: isProjectsRoute(pathname),
    },
    {
      href: "/settings/providers",
      label: "Providers",
      icon: KeyIcon,
      active: isProvidersRoute(pathname),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showBrand ? (
        <div className="shrink-0 px-2.5 pb-6 pt-1">
          <Wordmark onClick={onNavigate} tone={tone === "shell" ? "shell" : "ink"} />
        </div>
      ) : null}
      <nav
        aria-label="Primary"
        className="gk-sheet-scroll flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        <ul className="flex flex-col gap-0.5">
          {primary.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={item.active ? "page" : undefined}
                  className={itemClass(item.active, tone)}
                >
                  <Icon size={17} className="shrink-0" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {projectId ? (
          <ProjectBlock
            pathname={pathname}
            projectId={projectId}
            tone={tone}
            onNavigate={onNavigate}
          />
        ) : null}
      </nav>
      <VaultBlock tone={tone} onDone={onNavigate} />
    </div>
  );
}

function SidebarFallback() {
  return (
    <aside
      aria-hidden="true"
      className="fixed inset-y-0 left-0 hidden w-64 bg-shell md:block"
    />
  );
}

function MobileMenu({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) {
      dialog.showModal();
    }
    closeRef.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Main menu"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className="gk-layer inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-[min(88vw,340px)] max-w-none overflow-hidden rounded-l-[26px] border-y-0 border-r-0 bg-surface md:hidden"
    >
      <div className="flex h-full min-h-0 flex-col px-4 pb-5 pt-5">
        <div className="flex shrink-0 items-center justify-between gap-3 px-1.5 pb-5">
          <Wordmark onClick={onClose} tone="ink" compact />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex size-11 items-center justify-center rounded-[12px] border border-line-strong text-ink"
          >
            <XIcon size={18} />
          </button>
        </div>
        <SidebarContent
          pathname={pathname}
          onNavigate={onClose}
          tone="surface"
          showBrand={false}
        />
      </div>
    </dialog>
  );
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    onCloseMobile();
  }, [pathname, onCloseMobile]);

  return (
    <>
      <aside className="gk-on-dark fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-shell px-4 pb-5 pt-7 text-shell-ink md:flex">
        <SidebarContent pathname={pathname} />
      </aside>
      <MobileMenu open={mobileOpen} onClose={onCloseMobile} pathname={pathname} />
    </>
  );
}

export { SidebarFallback };
