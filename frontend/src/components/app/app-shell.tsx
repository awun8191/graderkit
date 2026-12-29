"use client";

import { Suspense, useCallback, useState, type ReactNode } from "react";

import { TopbarActionContext } from "./topbar-action";
import { Sidebar, SidebarFallback } from "./sidebar";
import { Topbar, TopbarFallback } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [action, setAction] = useState<ReactNode>(null);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const openMobile = useCallback(() => setMobileOpen(true), []);

  return (
    <TopbarActionContext.Provider value={setAction}>
      <a
        href="#main-content"
        className="fixed -top-20 left-4 z-[200] rounded-[10px] bg-accent px-4 py-2.5 text-[13.5px] font-semibold leading-[20px] text-accent-ink shadow-[var(--shadow-soft)] focus:top-[72px] md:left-[268px]"
      >
        Skip to content
      </a>
      <div className="min-h-dvh bg-canvas">
        <Suspense fallback={<SidebarFallback />}>
          <Sidebar mobileOpen={mobileOpen} onCloseMobile={closeMobile} />
        </Suspense>
        <div className="md:pl-64">
          <Suspense fallback={<TopbarFallback />}>
            <Topbar action={action} onOpenMenu={openMobile} />
          </Suspense>
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1240px] px-4 pb-14 pt-6 md:px-9 md:pb-16 md:pt-8"
          >
            {children}
          </main>
        </div>
      </div>
    </TopbarActionContext.Provider>
  );
}
