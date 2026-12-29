"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { ProjectOverviewPage } from "@/features/projects/components/project-overview-page";

function ProjectOverviewInner({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: raw } = use(params);
  const projectId = Number(raw);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return (
      <MissingResource
        kicker="Not found"
        title="This project does not exist."
        description="Check the project ID or return to the project list."
        href="/projects"
        linkLabel="Back to projects"
      />
    );
  }
  return <ProjectOverviewPage projectId={projectId} />;
}

export default function ProjectOverviewRoute({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProjectOverviewInner params={params} />
    </Suspense>
  );
}
