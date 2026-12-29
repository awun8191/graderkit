"use client";

import { Suspense } from "react";

import { PageLoading } from "@/components/app/page-header";
import { DashboardPage } from "@/features/projects/components/dashboard-page";

export default function HomePage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <DashboardPage />
    </Suspense>
  );
}
