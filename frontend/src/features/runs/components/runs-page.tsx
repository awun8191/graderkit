"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MissingResource, PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PlusIcon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import {
  describeError,
  errorNextStep,
  isNotFound,
  type JudgeRun,
} from "@/lib/api/client";
import {
  formatDateTime,
  formatNumber,
  formatScore,
  padNumber,
  providerLabel,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { useEvaluators } from "@/features/evaluators/queries";
import { useProject } from "@/features/projects/queries";

import { getRun } from "../api";
import { useRuns } from "../queries";
import { NewRunDialog } from "./new-run-dialog";

export function RunsPage({ projectId }: { projectId: number }) {
  const router = useRouter();
  const projectQuery = useProject(projectId);
  const runsQuery = useRuns(projectId);
  const evaluatorsQuery = useEvaluators(projectId);
  const [runOpen, setRunOpen] = useState(false);

  const project = projectQuery.data;
  const runs = runsQuery.data ?? [];
  const evaluators = evaluatorsQuery.data ?? [];

  const detailQueries = useQueries({
    queries: runs.map((run) => ({
      queryKey: queryKeys.run(run.id),
      queryFn: () => getRun(run.id),
    })),
  });

  function evaluatorName(evaluatorId: number): string {
    const evaluator = evaluators.find((item) => item.id === evaluatorId);
    return evaluator?.name ?? `Evaluator ${padNumber(evaluatorId, 2)}`;
  }

  const columns: DataTableColumn<JudgeRun>[] = [
    {
      id: "run",
      header: "Run",
      cell: (run) => (
        <Link
          href={`/projects/${projectId}/runs/${run.id}`}
          onClick={(event) => event.stopPropagation()}
          className="gk-tabular inline-flex text-[13.5px] font-semibold leading-[1.4] text-accent underline-offset-4 hover:underline"
        >
          Run {run.id}
        </Link>
      ),
      className: "w-24",
    },
    {
      id: "evaluator",
      header: "Evaluator",
      cell: (run) => (
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-[1.4] text-ink">
            {evaluatorName(run.evaluator_id)}
          </p>
          <p className="gk-tabular mt-0.5 text-[12px] leading-[1.4] text-muted">
            Started {formatDateTime(run.started_at ?? run.created_at)}
          </p>
        </div>
      ),
    },
    {
      id: "judge",
      header: "Judge model",
      cell: (run) => (
        <div className="min-w-0">
          <p
            className="max-w-[200px] truncate font-mono text-[12px] leading-[1.45] text-ink-soft"
            title={run.judge_model}
          >
            {run.judge_model}
          </p>
          <p className="mt-0.5 text-[12px] leading-[1.35] text-muted">
            {providerLabel(run.judge_provider)}
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (run) => <RunStatusBadge status={run.status} />,
    },
    {
      id: "progress",
      header: "Progress",
      mobile: false,
      cell: (run) => {
        const completed = run.completed_items ?? 0;
        const failed = run.failed_items ?? 0;
        const total = run.total_items ?? 0;
        const done = completed + failed;
        return (
          <div className="flex w-32 flex-col gap-1.5">
            <span className="gk-tabular text-[12.5px] font-medium leading-[1.3] text-ink-soft">
              {formatNumber(done)} / {formatNumber(total)}
            </span>
            <ProgressBar
              value={total > 0 ? done / total : 0}
              label={`Run ${run.id} progress`}
            />
          </div>
        );
      },
    },
    {
      id: "mean",
      header: "Mean score",
      align: "right",
      cell: (run) => {
        const index = runs.findIndex((item) => item.id === run.id);
        const detail = detailQueries[index];
        if (detail?.isLoading) {
          return <Skeleton className="ml-auto h-3.5 w-10" />;
        }
        return (
          <span className="gk-tabular text-[13.5px] font-bold text-ink">
            {formatScore(detail?.data?.stats.mean_score)}
          </span>
        );
      },
    },
  ];

  if (projectQuery.isError && isNotFound(projectQuery.error)) {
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

  if (projectQuery.isLoading) {
    return <PageLoading />;
  }

  if (!project) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Runs" title="Runs" />
        <ErrorState
          message={describeError(projectQuery.error)}
          nextStep={errorNextStep(projectQuery.error)}
          onRetry={() => void projectQuery.refetch()}
        />
      </div>
    );
  }

  const actions = (
    <Button variant="primary" onClick={() => setRunOpen(true)}>
      <PlusIcon size={15} />
      New run
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <TopbarAction>{actions}</TopbarAction>
      <PageHeader
        kicker={`Project ${padNumber(projectId)}`}
        title="Runs"
        description="Start judge runs and compare scores across your rubric levels."
        actions={actions}
      />

      <DataTable
        data={runs}
        columns={columns}
        rowId={(run) => String(run.id)}
        caption="Judge runs of this project"
        total={runs.length}
        page={1}
        limit={Math.max(100, runs.length)}
        pages={1}
        onPageChange={() => undefined}
        onLimitChange={() => undefined}
        loading={runsQuery.isLoading}
        error={
          runsQuery.isError
            ? {
                message: describeError(runsQuery.error),
                nextStep: errorNextStep(runsQuery.error),
              }
            : null
        }
        onRetry={() => void runsQuery.refetch()}
        onRowClick={(run) => router.push(`/projects/${projectId}/runs/${run.id}`)}
        hidePagination
        itemLabel="runs"
        mobilePrimaryColumnId="evaluator"
        empty={
          <EmptyState
            kicker="No runs yet"
            message="Start a judge run when the project has cases, a rubric and a stored provider key."
            action={
              <Button variant="primary" onClick={() => setRunOpen(true)}>
                New run
              </Button>
            }
          />
        }
      />

      <NewRunDialog
        project={project}
        open={runOpen}
        onClose={() => setRunOpen(false)}
        onCreated={(runId) => {
          router.push(`/projects/${projectId}/runs/${runId}`);
        }}
      />
    </div>
  );
}
