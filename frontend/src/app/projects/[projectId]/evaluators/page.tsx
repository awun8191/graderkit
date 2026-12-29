"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { EvaluatorsPage } from "@/features/evaluators/components/evaluators-page";

function EvaluatorsInner({ params }: { params: Promise<{ projectId: string }> }) {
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
  return <EvaluatorsPage projectId={projectId} />;
}

export default function EvaluatorsRoute({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <EvaluatorsInner params={params} />
    </Suspense>
  );
}
