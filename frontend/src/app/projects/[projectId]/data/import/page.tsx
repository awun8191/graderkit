"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { ImportPage } from "@/features/datasets/components/import-page";

function ImportInner({ params }: { params: Promise<{ projectId: string }> }) {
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
  return <ImportPage projectId={projectId} />;
}

export default function ImportRoute({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ImportInner params={params} />
    </Suspense>
  );
}
