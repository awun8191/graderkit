"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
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
  formatScore,
  padNumber,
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
          className="gk-tabular inline-flex items-center border-b border-transparent font-mono text-[12px] uppercase tracking-[0.06em] text-accent transition-colors duration-150 ease-ui hover:border-accent"
        >
          Run {run.id}
        </Link>
      ),
    },
    {
      id: "evaluator",
      header: "Evaluator",
      cell: (run) => (
        <span className="text-[14px] leading-[1.45] text-ink">
          {evaluatorName(run.evaluator_id)}
        </span>
      ),
    },
    {
      id: "judge",
      header: "Judge model",
      cell: (run) => (
        <span className="inline-flex max-w-[240px] items-center gap-1 font-mono text-[12px] leading-[1.4]">
          <span className="shrink-0 text-muted">{run.judge_provider ?? "model"} /</span>
          <span className="truncate text-ink" title={run.judge_model}>
            {run.judge_model}
          </span>
        </span>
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
      cell: (run) => {
        const completed = run.completed_items ?? 0;
        const total = run.total_items ?? 0;
        return (
          <div className="flex w-28 flex-col gap-1.5">
            <span className="gk-tabular font-mono text-[11px] leading-[1.4] text-ink">
              {completed} / {total}
            </span>
            <ProgressBar value={total > 0 ? completed / total : 0} label="Run progress" />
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
          return <Skeleton className="ml-auto h-3 w-10" />;
        }
        return (
          <span className="gk-tabular font-mono text-[13px] text-ink">
            {formatScore(detail?.data?.stats.mean_score)}
          </span>
        );
      },
    },
    {
      id: "created",
      header: "Created",
      cell: (run) => (
        <span className="gk-tabular font-mono text-[11px] leading-[1.4] text-muted">
          {formatDateTime(run.created_at)}
        </span>
      ),
    },
  ];

  if (projectQuery.isError && isNotFound(projectQuery.error)) {
    return (
      <div className="flex flex-col gap-8">
        <div className="border-b border-hairline pb-6">
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
            Not found
          </p>
          <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
            This project does not exist.
          </h1>
          <p className="mt-2 text-[15px] leading-[1.6] text-ink-soft">
            Check the project ID or return to the project list.
          </p>
        </div>
        <div>
          <Link href="/projects" className={buttonClasses({ variant: "primary" })}>
            Back to projects
          </Link>
        </div>
      </div>
    );
  }

  if (projectQuery.isLoading) {
    return <PageLoading />;
  }

  if (!project) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader kicker="Runs" title="Runs" />
        <ErrorState
          message={describeError(projectQuery.error)}
          nextStep={errorNextStep(projectQuery.error)}
          onRetry={() => void projectQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button size="small" variant="primary" onClick={() => setRunOpen(true)}>
          New run
        </Button>
      </TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Runs`}
        title="Runs"
        description="Start judge runs and review the scores of this project."
        actions={
          <Button variant="primary" onClick={() => setRunOpen(true)}>
            New run
          </Button>
        }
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
        itemLabel="RUNS"
        empty={
          <EmptyState
            kicker="No runs yet"
            message="Start a run when your data is ready."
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
