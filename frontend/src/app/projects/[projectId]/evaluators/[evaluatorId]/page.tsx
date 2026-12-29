"use client";

import { Suspense, use } from "react";

import { MissingResource, PageLoading } from "@/components/app/page-header";
import { EvaluatorEditorPage } from "@/features/evaluators/components/evaluator-editor-page";

function EvaluatorInner({
  params,
}: {
  params: Promise<{ projectId: string; evaluatorId: string }>;
}) {
  const { projectId: rawProject, evaluatorId: rawEvaluator } = use(params);
  const projectId = Number(rawProject);
  const evaluatorId = Number(rawEvaluator);
  if (
    !Number.isInteger(projectId) ||
    projectId <= 0 ||
    !Number.isInteger(evaluatorId) ||
    evaluatorId <= 0
  ) {
    return (
      <MissingResource
        kicker="Not found"
        title="This evaluator does not exist."
        description="Check the evaluator ID or return to the evaluator list."
        href="/projects"
        linkLabel="Back to projects"
      />
    );
  }
  return <EvaluatorEditorPage projectId={projectId} evaluatorId={evaluatorId} />;
}

export default function EvaluatorRoute({
  params,
}: {
  params: Promise<{ projectId: string; evaluatorId: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      <EvaluatorInner params={params} />
    </Suspense>
  );
}
