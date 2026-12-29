"use client";

import { Suspense } from "react";

import { PageLoading } from "@/components/app/page-header";
import { ProvidersPage } from "@/features/providers/components/providers-page";

export default function ProvidersRoute() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProvidersPage />
    </Suspense>
  );
}
