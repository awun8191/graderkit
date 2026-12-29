"use client";

import { Suspense } from "react";

import { PageLoading } from "@/components/app/page-header";
import { ProjectsPage } from "@/features/projects/components/projects-page";

export default function ProjectsRoute() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProjectsPage />
    </Suspense>
  );
}
