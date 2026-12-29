"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { RunDetailPage } from "@/features/runs/components/run-detail-page";

function RunDetailInner({
  params,
}: {
  params: Promise<{ projectId: string; runId: string }>;
}) {
  const { projectId: rawProject, runId: rawRun } = use(params);
  const projectId = Number(rawProject);
  const runId = Number(rawRun);
  if (
    !Number.isInteger(projectId) ||
    projectId <= 0 ||
    !Number.isInteger(runId) ||
    runId <= 0
  ) {
    return (
      <MissingResource
        kicker="Not found"
        title="This run does not exist."
        description="Check the run ID or return to the run list."
        href="/projects"
        linkLabel="Back to projects"
      />
    );
  }
  return <RunDetailPage projectId={projectId} runId={runId} />;
}

export default function RunDetailRoute({
  params,
}: {
  params: Promise<{ projectId: string; runId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <RunDetailInner params={params} />
    </Suspense>
  );
}
