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
        className="sr-only z-[200] rounded-[10px] bg-accent px-4 py-2.5 text-[13.5px] font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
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
