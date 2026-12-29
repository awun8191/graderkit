"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { DataPage } from "@/features/datasets/components/data-page";

function DataInner({ params }: { params: Promise<{ projectId: string }> }) {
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
  return <DataPage projectId={projectId} />;
}

export default function DataRoute({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <DataInner params={params} />
    </Suspense>
  );
}
