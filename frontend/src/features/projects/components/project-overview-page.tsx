"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  MissingResource,
  PageHeader,
  PageLoading,
} from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { ArrowRightIcon, ChevronRightIcon } from "@/components/ui/icons";
import { RouteStrip, type RouteStop } from "@/components/ui/route-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError, errorNextStep, isNotFound } from "@/lib/api/client";
import {
  formatDateTime,
  formatNumber,
  formatScore,
  padNumber,
  providerLabel,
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
    <section className="gk-panel flex min-w-0 flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
          {title}
        </h2>
        {action}
      </div>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

function InlineAction({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-9 items-center rounded-[8px] px-1 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
    >
      {children}
    </button>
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
      <MissingResource
        kicker="Not found"
        title="This project does not exist."
        description="Check the project ID or return to the project list."
        href="/projects"
        linkLabel="Back to projects"
      />
    );
  }

  if (projectQuery.isError || !project) {
    return (
      <div className="flex flex-col gap-6">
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
  const latestStats = latestRunDetail.data?.stats ?? null;
  const latestMean = latestStats?.mean_score ?? null;
  const latestEvaluator = latestRun
    ? evaluators.find((item) => item.id === latestRun.evaluator_id)
    : undefined;

  const defaultKey =
    project.judge_key_id !== null && project.judge_key_id !== undefined
      ? keysQuery.data?.find((keyItem) => keyItem.id === project.judge_key_id) ?? null
      : null;
  const defaultEvaluator =
    project.default_evaluator_id !== null &&
    project.default_evaluator_id !== undefined
      ? evaluators.find((item) => item.id === project.default_evaluator_id) ?? null
      : null;
  const hasDefaultJudge =
    Boolean(project.judge_key_id) &&
    Boolean(project.judge_model) &&
    Boolean(project.default_evaluator_id);

  const latestTotal = latestStats?.total_items ?? latestRun?.total_items ?? 0;
  const latestCompleted = latestStats?.completed_items ?? latestRun?.completed_items ?? 0;
  const latestFailed = latestStats?.failed_items ?? latestRun?.failed_items ?? 0;
  const latestScored = latestCompleted + latestFailed;
  const latestRated = latestStats?.human_rated_items ?? 0;
  const latestStage =
    latestRun?.status === "completed"
      ? 3
      : latestScored >= latestTotal && latestTotal > 0
        ? 3
        : latestScored > 0
          ? 2
          : 1;
  const latestStops: RouteStop[] = latestRun
    ? [
        {
          label: "Queued",
          detail: `${formatNumber(latestTotal)} responses`,
          state: latestStage > 1 ? "done" : "current",
        },
        {
          label: "Judging",
          detail: `${formatNumber(latestScored)} scored`,
          state: latestStage > 2 ? "done" : latestStage === 2 ? "current" : "todo",
        },
        {
          label: "Review",
          detail: latestRated > 0 ? `${formatNumber(latestRated)} human rated` : "Human ratings",
          state: latestStage > 2 ? "current" : "todo",
        },
      ]
    : [];

  const headerActions = (
    <>
      <Button variant="secondary" onClick={() => setEditOpen(true)}>
        Edit project
      </Button>
      <Button variant="primary" onClick={() => setRunOpen(true)}>
        New run
      </Button>
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <TopbarAction>{headerActions}</TopbarAction>
      <PageHeader
        kicker={`Project ${padNumber(project.id)}`}
        title={project.name}
        description={
          project.description ??
          "Review project settings, the default judge and the latest run."
        }
        actions={headerActions}
      />

      <section className="gk-panel grid grid-cols-2 gap-y-5 px-5 py-5 sm:grid-cols-4 sm:px-6">
        {[
          { value: formatNumber(datasets.length), label: "Datasets" },
          { value: formatNumber(caseCount), label: "Cases" },
          { value: formatNumber(runs.length), label: "Judge runs" },
          { value: formatScore(latestMean), label: "Latest mean score" },
        ].map((metric, index) => (
          <div
            key={metric.label}
            className={index > 0 ? "sm:border-l sm:border-hairline sm:pl-5" : ""}
          >
            <p className="gk-tabular text-[26px] font-bold leading-none tracking-[-0.03em] text-ink">
              {metric.value}
            </p>
            <p className="mt-2 text-[12.5px] font-medium leading-[1.3] text-muted">
              {metric.label}
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel
          title="Latest run"
          action={
            latestRun ? (
              <Link
                href={`/projects/${project.id}/runs`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-1 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
              >
                All runs
                <ArrowRightIcon size={14} />
              </Link>
            ) : undefined
          }
        >
          {runsQuery.isLoading ? (
            <div className="flex flex-col gap-3" aria-hidden="true">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-4 h-2 w-full" />
              <Skeleton className="h-13 w-full rounded-[12px]" />
            </div>
          ) : latestRun ? (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <RunStatusBadge status={latestRun.status} />
                <span className="gk-tabular text-[12.5px] text-muted">
                  Run {latestRun.id} · {formatDateTime(latestRun.created_at)}
                </span>
              </div>
              <h3 className="mt-2 text-[22px] font-bold leading-[1.2] tracking-[-0.025em] text-ink">
                {latestEvaluator?.name ?? `Evaluator ${padNumber(latestRun.evaluator_id, 2)}`}
              </h3>
              <p className="mt-1 font-mono text-[12px] leading-[1.45] text-muted">
                {providerLabel(latestRun.judge_provider)} / {latestRun.judge_model}
              </p>
              <RouteStrip className="mt-5" stops={latestStops} />
              <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-hairline pt-4">
                <div>
                  <p className="gk-tabular text-[22px] font-bold leading-none text-ink">
                    {formatNumber(latestScored)}
                    <span className="text-[14px] font-medium text-muted">
                      {" "}
                      / {formatNumber(latestTotal)}
                    </span>
                  </p>
                  <p className="mt-1.5 text-[12px] text-muted">Scored</p>
                </div>
                <div>
                  <p className="gk-tabular text-[22px] font-bold leading-none text-ink">
                    {formatScore(latestMean)}
                  </p>
                  <p className="mt-1.5 text-[12px] text-muted">Mean score</p>
                </div>
                <div>
                  <p className="gk-tabular text-[22px] font-bold leading-none text-ink">
                    {formatNumber(latestFailed)}
                  </p>
                  <p className="mt-1.5 text-[12px] text-muted">Failed</p>
                </div>
                <Link
                  href={`/projects/${project.id}/runs/${latestRun.id}`}
                  className={buttonClasses({
                    variant: "primary",
                    className: "ml-auto max-sm:w-full",
                  })}
                >
                  Open run
                  <ChevronRightIcon size={15} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-start justify-center gap-3 rounded-[16px] border border-dashed border-card-border bg-plate/60 px-5 py-6">
              <p className="text-[14px] font-semibold text-ink">No runs yet</p>
              <p className="max-w-[48ch] text-[13.5px] leading-[1.55] text-muted">
                Import a dataset and make sure the project has a rubric. Then start a
                judge run to see scores here.
              </p>
              <Button variant="primary" size="small" onClick={() => setRunOpen(true)}>
                New run
              </Button>
            </div>
          )}
        </Panel>

        <Panel
          title="Default judge"
          action={
            hasDefaultJudge ? (
              <InlineAction onClick={() => setEditOpen(true)}>Edit judge</InlineAction>
            ) : undefined
          }
        >
          {hasDefaultJudge ? (
            <dl className="flex flex-col">
              {[
                {
                  label: "Provider key",
                  value: defaultKey
                    ? `${providerLabel(defaultKey.provider)} / ${defaultKey.label}`
                    : `Key ${project.judge_key_id}`,
                  mono: false,
                },
                {
                  label: "Model",
                  value: project.judge_model ?? "-",
                  mono: true,
                },
                {
                  label: "Evaluator",
                  value: defaultEvaluator
                    ? defaultEvaluator.name
                    : `Evaluator ${padNumber(project.default_evaluator_id ?? 0, 2)}`,
                  mono: false,
                },
              ].map((row, index) => (
                <div
                  key={row.label}
                  className={
                    index > 0
                      ? "border-t border-hairline py-3 first:pt-0"
                      : "pb-3"
                  }
                >
                  <dt className="text-[12px] font-semibold leading-[1.4] text-muted">
                    {row.label}
                  </dt>
                  <dd
                    className={
                      row.mono
                        ? "mt-1 break-all font-mono text-[12.5px] leading-[1.5] text-ink"
                        : "mt-1 text-[13.5px] leading-[1.45] text-ink"
                    }
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="flex flex-1 flex-col items-start gap-3 rounded-[16px] border border-dashed border-card-border bg-plate/60 px-5 py-6">
              <p className="text-[14px] font-semibold text-ink">
                No default judge is set
              </p>
              <p className="max-w-[40ch] text-[13.5px] leading-[1.55] text-muted">
                Pick a stored key, a live model and an evaluator so new runs start
                from the right setup.
              </p>
              <Button variant="secondary" size="small" onClick={() => setEditOpen(true)}>
                Set up judge
              </Button>
            </div>
          )}
        </Panel>

        <Panel
          title="System instructions"
          action={
            <InlineAction onClick={() => setEditOpen(true)}>
              Edit instructions
            </InlineAction>
          }
        >
          {project.system_prompt ? (
            <p className="line-clamp-6 whitespace-pre-line break-words rounded-[14px] bg-plate p-4 text-[13.5px] leading-[1.6] text-ink-soft">
              {project.system_prompt}
            </p>
          ) : (
            <div className="flex flex-1 flex-col items-start gap-2 rounded-[16px] border border-dashed border-card-border bg-plate/60 px-5 py-5">
              <p className="text-[13.5px] leading-[1.55] text-muted">
                No system instructions yet. Add them so the judge knows how the
                assistant should behave.
              </p>
              <InlineAction onClick={() => setEditOpen(true)}>
                Add instructions
              </InlineAction>
            </div>
          )}
        </Panel>

        <Panel
          title="Datasets"
          action={
            <Link
              href={`/projects/${project.id}/data/import`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-1 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
            >
              Import CSV
              <ArrowRightIcon size={14} />
            </Link>
          }
        >
          {datasetsQuery.isLoading ? (
            <div className="flex flex-col gap-3" aria-hidden="true">
              <Skeleton className="h-12 w-full rounded-[12px]" />
              <Skeleton className="h-12 w-full rounded-[12px]" />
            </div>
          ) : datasets.length === 0 ? (
            <div className="flex flex-1 flex-col items-start gap-3 rounded-[16px] border border-dashed border-card-border bg-plate/60 px-5 py-5">
              <p className="text-[13.5px] leading-[1.55] text-muted">
                No datasets yet. Import a CSV of questions and AI responses to fill the
                data table.
              </p>
              <Link
                href={`/projects/${project.id}/data/import`}
                className={buttonClasses({ variant: "primary", size: "small" })}
              >
                Import CSV
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col">
              {datasets.map((dataset) => (
                <li
                  key={dataset.id}
                  className="flex items-center justify-between gap-3 border-t border-hairline py-3 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-ink">
                      {dataset.name}
                    </p>
                    <p className="gk-tabular mt-0.5 text-[12px] text-muted">
                      {formatNumber(dataset.case_count)}{" "}
                      {dataset.case_count === 1 ? "case" : "cases"}
                      {dataset.source_filename ? ` · ${dataset.source_filename}` : ""}
                    </p>
                  </div>
                  <Link
                    href={`/projects/${project.id}/data?dataset=${dataset.id}`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-[8px] px-1 text-[12.5px] font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    View data
                    <ChevronRightIcon size={14} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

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
