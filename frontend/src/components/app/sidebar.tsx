"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { XIcon } from "@/components/ui/icons";
import { useVault } from "@/features/vault/vault-context";
import { cx, padNumber } from "@/lib/format";

import { Wordmark } from "./wordmark";

const navItemBase =
  "flex h-10 items-center border-l-2 px-5 font-mono text-[11px] uppercase leading-none tracking-[0.12em] transition-colors duration-150 ease-ui";

function itemClass(active: boolean): string {
  return cx(
    navItemBase,
    active
      ? "border-accent bg-accent-soft text-accent"
      : "border-transparent text-ink-soft hover:bg-row-hover hover:text-ink",
  );
}

function VaultStatusRow() {
  const vault = useVault();
  const loading = vault.isLoading;
  const errored = vault.isError && !vault.status;
  const initialized = vault.status?.initialized === true;
  const unlocked = initialized && vault.status?.unlocked === true;
  const label = loading
    ? "CHECKING"
    : errored
      ? "ERROR"
      : !initialized
        ? "NOT SET"
        : unlocked
          ? "UNLOCKED"
          : "LOCKED";

  const content = (
    <span className="flex flex-col items-start gap-1">
      <span className="flex items-center gap-2 font-mono text-[10px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
        <span
          aria-hidden="true"
          className={cx("size-1.5", unlocked ? "bg-success" : "bg-muted")}
        />
        Vault
      </span>
      <span
        className={cx(
          "gk-tabular font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em]",
          unlocked ? "text-ink" : loading ? "text-muted" : "text-warning",
        )}
      >
        {label}
      </span>
    </span>
  );

  if (unlocked) {
    return (
      <DropdownMenu
        label="Vault actions"
        trigger={content}
        placement="top"
        align="start"
        buttonVariant="ghost"
        triggerClassName="h-auto w-full justify-start rounded-lg px-2 py-2 hover:bg-row-hover"
        items={[
          {
            id: "lock",
            label: "Lock vault",
            disabled: vault.isLocking,
            onSelect: () => {
              vault.lock();
            },
          },
        ]}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (loading) {
          return;
        }
        if (errored) {
          vault.refetch();
          return;
        }
        if (!initialized) {
          vault.openSetup();
        } else {
          vault.openUnlock();
        }
      }}
      disabled={loading}
      aria-busy={loading || undefined}
      aria-label={
        loading
          ? "Checking the vault"
          : errored
            ? "Retry vault status"
            : initialized
              ? "Unlock the vault"
              : "Set up the vault"
      }
      className="flex w-full flex-col items-start gap-1 rounded-lg px-2 py-2 text-left transition-colors duration-150 ease-ui hover:bg-row-hover disabled:pointer-events-none"
    >
      {content}
    </button>
  );
}

function SidebarContent({
  pathname,
  onNavigate,
  showBrand = true,
}: {
  pathname: string;
  onNavigate?: () => void;
  showBrand?: boolean;
}) {
  const projectMatch = /^\/projects\/(\d+)/.exec(pathname);
  const projectId = projectMatch ? Number(projectMatch[1]) : null;
  const base = projectId ? `/projects/${projectId}` : null;

  const primary = [
    { href: "/", label: "Dashboard", active: pathname === "/" },
    {
      href: "/projects",
      label: "Projects",
      active: pathname === "/projects",
    },
    {
      href: "/settings/providers",
      label: "Keys",
      active: pathname.startsWith("/settings"),
    },
  ];

  const projectNav =
    base && projectId
      ? [
          {
            href: base,
            label: "Overview",
            active: pathname === base,
          },
          {
            href: `${base}/data`,
            label: "Data",
            active: pathname.startsWith(`${base}/data`),
          },
          {
            href: `${base}/evaluators`,
            label: "Evaluators",
            active: pathname.startsWith(`${base}/evaluators`),
          },
          {
            href: `${base}/runs`,
            label: "Runs",
            active: pathname.startsWith(`${base}/runs`),
          },
        ]
      : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {showBrand ? (
        <div className="flex h-14 shrink-0 items-center border-b border-hairline px-5">
          <Wordmark onClick={onNavigate} />
        </div>
      ) : null}
      <nav aria-label="Primary" className="flex min-h-0 flex-1 flex-col overflow-y-auto py-3">
        <ul className="flex flex-col">
          {primary.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={item.active ? "page" : undefined}
                className={itemClass(item.active)}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        {base && projectId ? (
          <div className="mt-4">
            <div className="border-t border-hairline px-5 pb-1.5 pt-4">
              <p className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
                Project / {padNumber(projectId, 2)}
              </p>
            </div>
            <ul className="flex flex-col">
              {projectNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={item.active ? "page" : undefined}
                    className={itemClass(item.active)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </nav>
      <div className="shrink-0 border-t border-hairline p-3">
        <VaultStatusRow />
      </div>
    </div>
  );
}

function SidebarFallback() {
  return (
    <aside
      aria-hidden="true"
      className="fixed inset-y-0 left-0 hidden w-60 border-r border-hairline bg-surface md:block"
    />
  );
}

function SidebarInner({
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

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-hairline bg-surface md:block">
        <SidebarContent pathname={pathname} />
      </aside>
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
          className="fixed inset-0 z-50 flex flex-col bg-surface md:hidden"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-hairline px-4">
            <Wordmark onClick={onCloseMobile} />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="inline-flex size-11 items-center justify-center rounded-lg text-ink"
            >
              <XIcon size={18} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <SidebarContent
              pathname={pathname}
              onNavigate={onCloseMobile}
              showBrand={false}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return <SidebarInner mobileOpen={mobileOpen} onCloseMobile={onCloseMobile} />;
}

export { SidebarFallback };
