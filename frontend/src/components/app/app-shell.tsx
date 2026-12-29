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
      <div className="min-h-dvh bg-canvas">
        <Suspense fallback={<SidebarFallback />}>
          <Sidebar mobileOpen={mobileOpen} onCloseMobile={closeMobile} />
        </Suspense>
        <div className="md:pl-60">
          <Suspense fallback={<TopbarFallback />}>
            <Topbar action={action} onOpenMenu={openMobile} />
          </Suspense>
          <main className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
            {children}
          </main>
        </div>
      </div>
    </TopbarActionContext.Provider>
  );
}
