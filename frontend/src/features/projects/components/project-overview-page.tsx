"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Score } from "@/components/ui/score";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  describeError,
  errorNextStep,
  isNotFound,
} from "@/lib/api/client";
import {
  formatDateTime,
  formatNumber,
  formatScore,
  providerLabel,
  padNumber,
} from "@/lib/format";
import { useDatasets } from "@/features/datasets/queries";
import { useEvaluators } from "@/features/evaluators/queries";
import { useKeys } from "@/features/providers/queries";
import { NewRunDialog } from "@/features/runs/components/new-run-dialog";
import { useRun, useRuns } from "@/features/runs/queries";

import { useProject } from "../queries";
import { EditProjectDialog } from "./project-dialogs";

function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border border-hairline bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-[1.3] text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ProjectOverviewPage({ projectId }: { projectId: number }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const projectQuery = useProject(projectId);
  const datasetsQuery = useDatasets(projectId);
  const evaluatorsQuery = useEvaluators(projectId);
  const runsQuery = useRuns(projectId);
  const keysQuery = useKeys();

  const project = projectQuery.data;
  const runs = runsQuery.data ?? [];
  const latestRun = [...runs].sort((a, b) => {
    if (a.created_at === b.created_at) {
      return b.id - a.id;
    }
    return a.created_at < b.created_at ? 1 : -1;
  })[0];
  const latestRunDetail = useRun(latestRun?.id ?? 0);

  if (projectQuery.isLoading) {
    return <PageLoading />;
  }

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

  if (projectQuery.isError || !project) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader kicker="Project" title="Project overview" />
        <ErrorState
          message={describeError(projectQuery.error)}
          nextStep={errorNextStep(projectQuery.error)}
          onRetry={() => void projectQuery.refetch()}
        />
      </div>
    );
  }

  const datasets = datasetsQuery.data ?? [];
  const evaluators = evaluatorsQuery.data ?? [];
  const caseCount = datasets.reduce((sum, dataset) => sum + dataset.case_count, 0);
  const latestMean = latestRunDetail.data?.stats.mean_score ?? null;

  const defaultKey =
    project.judge_key_id !== null && project.judge_key_id !== undefined
      ? keysQuery.data?.find((keyItem) => keyItem.id === project.judge_key_id) ?? null
      : null;
  const defaultEvaluator =
    project.default_evaluator_id !== null && project.default_evaluator_id !== undefined
      ? evaluators.find((evaluator) => evaluator.id === project.default_evaluator_id) ?? null
      : null;
  const hasDefaultJudge =
    Boolean(project.judge_key_id) &&
    Boolean(project.judge_model) &&
    Boolean(project.default_evaluator_id);

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button size="small" variant="secondary" onClick={() => setEditOpen(true)}>
          Edit
        </Button>
        <Button size="small" variant="primary" onClick={() => setRunOpen(true)}>
          New run
        </Button>
      </TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(project.id, 2)}`}
        title={project.name}
        description={project.description ?? "Review project settings and the latest run."}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button variant="primary" onClick={() => setRunOpen(true)}>
              New run
            </Button>
          </>
        }
      />

      <p className="text-[13px] leading-[1.5] text-ink-soft">
        <span className="gk-tabular font-mono text-ink">{datasets.length}</span> datasets
        {" · "}
        <span className="gk-tabular font-mono text-ink">{formatNumber(caseCount)}</span>{" "}
        cases{" · "}
        <span className="gk-tabular font-mono text-ink">{formatNumber(runs.length)}</span>{" "}
        runs{" · "}Latest mean score{" "}
        <span className="gk-tabular font-mono text-ink">{formatScore(latestMean)}</span>
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="System instructions"
          action={
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
            >
              Edit instructions
            </button>
          }
        >
          {project.system_prompt ? (
            <p className="line-clamp-4 whitespace-pre-line break-words font-mono text-[12px] leading-[1.5] text-ink-soft">
              {project.system_prompt}
            </p>
          ) : (
            <p className="text-[13px] leading-[1.5] text-muted">
              No system instructions yet. Add them so the judge has context.
            </p>
          )}
        </Panel>

        <Panel
          title="Default judge"
          action={
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
            >
              Edit judge
            </button>
          }
        >
          {hasDefaultJudge ? (
            <dl className="flex flex-col gap-2">
              <div>
                <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                  Key
                </dt>
                <dd className="text-[13px] leading-[1.45] text-ink">
                  {defaultKey
                    ? `${providerLabel(defaultKey.provider)} / ${defaultKey.label}`
                    : `Key ${project.judge_key_id}`}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                  Model
                </dt>
                <dd className="gk-tabular break-all font-mono text-[12px] leading-[1.45] text-ink">
                  {project.judge_model}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                  Evaluator
                </dt>
                <dd className="text-[13px] leading-[1.45] text-ink">
                  {defaultEvaluator
                    ? defaultEvaluator.name
                    : `Evaluator ${padNumber(project.default_evaluator_id ?? 0, 2)}`}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-[13px] leading-[1.5] text-muted">
              No default judge is set. Edit the project to choose a key and model.
            </p>
          )}
        </Panel>

        <Panel
          title="Latest run"
          action={
            latestRun ? (
              <Link
                href={`/projects/${project.id}/runs/${latestRun.id}`}
                className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
              >
                Open run
              </Link>
            ) : undefined
          }
        >
          {runsQuery.isLoading ? (
            <div className="flex flex-col gap-2" aria-hidden="true">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-1 w-full" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : latestRun ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <RunStatusBadge status={latestRun.status} />
                <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  Run {latestRun.id}
                </span>
              </div>
              <div>
                <ProgressBar
                  value={
                    (latestRun.total_items ?? 0) > 0
                      ? (latestRun.completed_items ?? 0) / (latestRun.total_items ?? 1)
                      : 0
                  }
                  label="Latest run progress"
                />
                <p className="gk-tabular mt-2 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                  {latestRun.completed_items ?? 0} / {latestRun.total_items ?? 0} scored
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Mean score
                </span>
                {latestRunDetail.isLoading ? (
                  <Skeleton className="h-4 w-12" />
                ) : (
                  <Score value={latestRunDetail.data?.stats.mean_score} showBar />
                )}
              </div>
              <p className="gk-tabular font-mono text-[11px] leading-[1.4] text-muted">
                {formatDateTime(latestRun.created_at)}
              </p>
            </div>
          ) : (
            <p className="text-[13px] leading-[1.5] text-muted">
              No runs yet. Start a run when your data is ready.
            </p>
          )}
        </Panel>
      </div>

      {!datasetsQuery.isLoading && datasets.length === 0 ? (
        <EmptyState
          kicker="No data yet"
          message="Add a dataset to start."
          action={
            <Link
              href={`/projects/${project.id}/data/import`}
              className={buttonClasses({ variant: "primary" })}
            >
              Import CSV
            </Link>
          }
        />
      ) : null}

      <EditProjectDialog
        project={project}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
      <NewRunDialog
        project={project}
        open={runOpen}
        onClose={() => setRunOpen(false)}
        onCreated={(runId) => {
          router.push(`/projects/${project.id}/runs/${runId}`);
        }}
      />
    </div>
  );
}
