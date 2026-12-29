"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { PageHeader, PageLoading, SectionHeading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CheckIcon, ChevronRightIcon } from "@/components/ui/icons";
import { RouteStrip, type RouteStop } from "@/components/ui/route-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  type JudgeRun,
  type ProjectSummary,
} from "@/lib/api/client";
import {
  cx,
  formatDateTime,
  formatNumber,
  formatScore,
  formatTime,
  padNumber,
  providerLabel,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { listEvaluators } from "@/features/evaluators/api";
import { useKeys } from "@/features/providers/queries";
import { getRun, listRuns } from "@/features/runs/api";
import { NewRunDialog } from "@/features/runs/components/new-run-dialog";
import { useJudgments, useRun } from "@/features/runs/queries";
import { useVault } from "@/features/vault/vault-context";

import { CreateProjectDialog } from "./project-dialogs";
import { useProjects } from "../queries";

type RecentRun = JudgeRun & { projectName: string };

function StatBlock({
  value,
  label,
  size = "md",
}: {
  value: string;
  label: string;
  size?: "md" | "lg";
}) {
  return (
    <div>
      <p
        className={cx(
          "gk-tabular font-bold leading-none tracking-[-0.025em] text-ink",
          size === "lg" ? "text-[28px] sm:text-[30px]" : "text-[22px]",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[12.5px] font-medium leading-[1.3] text-muted">
        {label}
      </p>
    </div>
  );
}

function DistributionBars({
  counts,
}: {
  counts: Array<{ label: string; count: number }>;
}) {
  const max = Math.max(1, ...counts.map((item) => item.count));
  return (
    <div className="flex items-end gap-3 pb-1 pt-7 sm:gap-5">
      {counts.map((item, index) => (
        <div key={item.label} className="flex min-w-0 flex-1 flex-col sm:max-w-[76px]">
          <div className="flex h-[54px] items-end">
            <div
              className={cx(
                "relative w-full max-w-[58px] rounded-t-[5px]",
                index === 0 ? "bg-accent" : "bg-accent/25",
              )}
              style={{ height: `${Math.max(14, (item.count / max) * 54)}px` }}
            >
              <span className="gk-tabular absolute -top-[22px] left-0 text-[12.5px] font-semibold leading-none text-ink">
                {formatNumber(item.count)}
              </span>
            </div>
          </div>
          <p className="mt-2 truncate text-[11.5px] leading-none text-muted" title={item.label}>
            {item.label}
          </p>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const vault = useVault();
  const projectsQuery = useProjects();
  const keysQuery = useKeys();
  const [createOpen, setCreateOpen] = useState(false);
  const [runDialogProject, setRunDialogProject] = useState<ProjectSummary | null>(null);
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);

  const runsQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: queryKeys.runs(project.id),
      queryFn: () => listRuns(project.id),
      enabled: Number.isInteger(project.id),
    })),
  });

  const evaluatorQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: queryKeys.evaluators(project.id),
      queryFn: () => listEvaluators(project.id),
      enabled: Number.isInteger(project.id),
    })),
  });

  const allRuns = useMemo<RecentRun[]>(() => {
    const rows: RecentRun[] = [];
    projects.forEach((project, index) => {
      const runs = runsQueries[index]?.data ?? [];
      for (const run of runs) {
        rows.push({ ...run, projectName: project.name });
      }
    });
    return rows.sort((a, b) => {
      if (a.created_at === b.created_at) {
        return b.id - a.id;
      }
      return a.created_at < b.created_at ? 1 : -1;
    });
  }, [projects, runsQueries]);

  const recentRuns = useMemo(() => allRuns.slice(0, 6), [allRuns]);

  const detailQueries = useQueries({
    queries: recentRuns.map((run) => ({
      queryKey: queryKeys.run(run.id),
      queryFn: () => getRun(run.id),
      enabled: run.id > 0,
    })),
  });

  const activeRuns = useMemo(
    () =>
      allRuns.filter(
        (run) => run.status === "pending" || run.status === "running",
      ),
    [allRuns],
  );
  const heroRun = activeRuns[0] ?? null;
  const heroDetailQuery = useRun(heroRun?.id ?? 0);
  const reviewQuery = useJudgments(
    heroRun?.id ?? 0,
    { status: "completed", page: 1, limit: 4, sort: "score", order: "asc" },
    Boolean(heroRun),
  );

  const loading =
    projectsQuery.isLoading || runsQueries.some((query) => query.isLoading);
  const hasError =
    projectsQuery.isError || runsQueries.some((query) => query.isError);
  const error =
    projectsQuery.error ?? runsQueries.find((query) => query.isError)?.error;

  const totalCases = projects.reduce((sum, project) => sum + project.case_count, 0);
  const totalRuns = allRuns.length;
  const completedRuns = allRuns.filter((run) => run.status === "completed").length;

  const selectedProject =
    (heroRun
      ? projects.find((project) => project.id === heroRun.project_id)
      : undefined) ??
    projects.find((project) => project.dataset_count > 0) ??
    projects[0] ??
    null;

  const checklist = [
    {
      key: "vault",
      label: "Set up the vault",
      done: vault.status?.initialized === true,
      linkLabel: vault.status?.initialized ? "Unlock" : "Set up vault",
      onAction: vault.status?.initialized ? vault.openUnlock : vault.openSetup,
    },
    {
      key: "key",
      label: "Add a provider key",
      done: (keysQuery.data?.length ?? 0) > 0,
      href: "/settings/providers",
      linkLabel: "Add key",
    },
    {
      key: "project",
      label: "Create a project",
      done: projects.length > 0,
      onAction: () => setCreateOpen(true),
      linkLabel: "New project",
    },
    {
      key: "dataset",
      label: "Import a dataset",
      done: projects.some((project) => project.dataset_count > 0),
      href: selectedProject
        ? `/projects/${selectedProject.id}/data/import`
        : "/projects",
      linkLabel: "Import CSV",
    },
    {
      key: "run",
      label: "Start a judge run",
      done: allRuns.length > 0,
      href: selectedProject ? `/projects/${selectedProject.id}/runs` : "/projects",
      linkLabel: "Open runs",
    },
  ];
  const remainingSteps = checklist.filter((item) => !item.done).length;
  const showChecklist = !loading && !hasError && remainingSteps > 0;

  const evaluatorName = (projectId: number, evaluatorId: number): string => {
    const projectIndex = projects.findIndex((project) => project.id === projectId);
    if (projectIndex < 0) {
      return "-";
    }
    const evaluator = evaluatorQueries[projectIndex]?.data?.find(
      (item) => item.id === evaluatorId,
    );
    return evaluator?.name ?? `Evaluator ${padNumber(evaluatorId, 2)}`;
  };

  function openNewRun() {
    if (selectedProject) {
      setRunDialogProject(selectedProject);
    } else {
      setCreateOpen(true);
    }
  }

  const heroEvaluator = heroRun
    ? evaluatorName(heroRun.project_id, heroRun.evaluator_id)
    : "";
  const heroStats = heroDetailQuery.data?.stats ?? null;
  const heroTotal = heroStats?.total_items ?? heroRun?.total_items ?? 0;
  const heroCompleted =
    heroStats?.completed_items ?? heroRun?.completed_items ?? 0;
  const heroFailed = heroStats?.failed_items ?? heroRun?.failed_items ?? 0;
  const heroScored = heroCompleted + heroFailed;
  const heroRated = heroStats?.human_rated_items ?? 0;
  const heroStage =
    heroTotal > 0 && heroScored >= heroTotal ? 3 : heroScored > 0 ? 2 : 1;
  const heroModel = heroRun
    ? `${providerLabel(heroRun.judge_provider)} / ${heroRun.judge_model}`
    : "";

  const heroStops: RouteStop[] = [
    {
      label: "Queued",
      detail: `${formatNumber(heroTotal)} responses`,
      state: heroStage > 1 ? "done" : "current",
    },
    {
      label: "Judging",
      detail: `${formatNumber(heroScored)} scored`,
      state: heroStage > 2 ? "done" : heroStage === 2 ? "current" : "todo",
    },
    {
      label: "Review",
      detail:
        heroRated > 0
          ? `${formatNumber(heroRated)} human rated`
          : heroFailed > 0
            ? `${formatNumber(heroFailed)} need a look`
            : "Human ratings",
      state: heroStage > 2 ? "current" : "todo",
    },
  ];

  const labelCounts = useMemo(
    () =>
      Object.entries(heroStats?.label_counts ?? {})
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 4),
    [heroStats?.label_counts],
  );

  const queueItems = reviewQuery.data?.items ?? [];

  const columns: DataTableColumn<RecentRun>[] = [
    {
      id: "run",
      header: "Run",
      cell: (run) => (
        <div className="min-w-0">
          <Link
            href={`/projects/${run.project_id}/runs/${run.id}`}
            onClick={(event) => event.stopPropagation()}
            className="block truncate text-[13.5px] font-semibold leading-[1.35] text-ink underline-offset-4 hover:text-accent hover:underline"
          >
            {evaluatorName(run.project_id, run.evaluator_id)}
          </Link>
          <span className="gk-tabular text-[12px] leading-[1.4] text-muted">
            Run {run.id} · {run.projectName}
          </span>
        </div>
      ),
    },
    {
      id: "judge",
      header: "Judge model",
      cell: (run) => (
        <span
          className="block max-w-[220px] truncate font-mono text-[12px] leading-[1.45] text-ink-soft"
          title={`${providerLabel(run.judge_provider)} / ${run.judge_model}`}
        >
          {run.judge_model}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (run) => <RunStatusBadge status={run.status} />,
    },
    {
      id: "mean-score",
      header: "Mean score",
      align: "right",
      cell: (run) => {
        const index = recentRuns.findIndex((item) => item.id === run.id);
        const detail = detailQueries[index]?.data;
        if (detailQueries[index]?.isLoading) {
          return <Skeleton className="ml-auto h-3.5 w-10" />;
        }
        return (
          <span className="gk-tabular text-[13.5px] font-semibold text-ink">
            {formatScore(detail?.stats.mean_score)}
          </span>
        );
      },
    },
    {
      id: "started",
      header: "Started",
      cell: (run) => (
        <span className="gk-tabular whitespace-nowrap text-[12.5px] leading-[1.4] text-muted">
          {formatDateTime(run.created_at)}
        </span>
      ),
    },
  ];

  const headerActions = (
    <>
      {projects.length > 0 ? (
        <Button variant="secondary" onClick={() => setCreateOpen(true)}>
          New project
        </Button>
      ) : null}
      <Button variant="primary" onClick={openNewRun}>
        {projects.length > 0 ? "New run" : "New project"}
      </Button>
    </>
  );

  const errorPanel = hasError ? (
    <ErrorState
      message={describeError(error)}
      nextStep={errorNextStep(error)}
      onRetry={() => {
        void projectsQuery.refetch();
        runsQueries.forEach((query) => void query.refetch());
      }}
    />
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <TopbarAction>{headerActions}</TopbarAction>
      <PageHeader
        kicker="Workspace"
        title="Overview"
        description={
          projects.length === 0 && !loading
            ? "Your local evaluation bench. Create a project to start scoring AI answers against your own rubric."
            : "Every project, run and score in one place. Pick up the active run or start a new one."
        }
        actions={headerActions}
      />

      {loading && !projectsQuery.data ? (
        <PageLoading />
      ) : errorPanel ? (
        errorPanel
      ) : (
        <>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.72fr)]">
            {heroRun ? (
              <section className="gk-panel flex min-w-0 flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
                    Active run · Run {heroRun.id}
                  </p>
                  <RunStatusBadge status={heroRun.status} />
                </div>
                <h2 className="mt-2.5 text-[25px] font-bold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[28px]">
                  {heroEvaluator || "Judge run"}
                </h2>
                <p className="mt-1.5 text-[13px] leading-[1.45] text-muted">
                  <span className="font-mono text-[12px]">{heroModel}</span>
                  {" · "}
                  Started{" "}
                  {formatTime(heroRun.started_at ?? heroRun.created_at)}
                  {heroRun.temperature !== undefined
                    ? ` · Temperature ${heroRun.temperature}`
                    : ""}
                </p>

                <RouteStrip className="mt-6" stops={heroStops} />

                {labelCounts.length > 0 ? (
                  <div className="mt-5 border-t border-hairline pt-1">
                    <DistributionBars counts={labelCounts} />
                  </div>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-4 border-t border-hairline pt-4">
                  <StatBlock value={formatNumber(heroScored)} label="Scored" size="lg" />
                  <StatBlock
                    value={formatScore(heroStats?.mean_score)}
                    label="Mean score"
                    size="lg"
                  />
                  <StatBlock
                    value={formatNumber(heroFailed)}
                    label="Failed"
                    size="lg"
                  />
                  <StatBlock
                    value={formatNumber(heroRated)}
                    label="Human rated"
                    size="lg"
                  />
                  <Link
                    href={`/projects/${heroRun.project_id}/runs/${heroRun.id}`}
                    className={buttonClasses({
                      variant: "primary",
                      className: "ml-auto max-sm:w-full",
                    })}
                  >
                    Open run
                    <ChevronRightIcon size={15} />
                  </Link>
                </div>
                <p className="sr-only" aria-live="polite">
                  {heroRun.status === "pending" ? "Queued" : "Running"},{" "}
                  {heroScored} of {heroTotal} scored.
                </p>
              </section>
            ) : (
              <section className="gk-panel flex min-w-0 flex-col p-5 sm:p-6">
                <p className="text-[12.5px] font-semibold leading-[1.4] text-muted">
                  {projects.length === 0 ? "Welcome to GraderKit" : "Ready when you are"}
                </p>
                <h2 className="mt-2.5 text-[25px] font-bold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[28px]">
                  {projects.length === 0
                    ? "Set up your local evaluation bench."
                    : "No run is in progress."}
                </h2>
                <p className="mt-2 max-w-[54ch] text-[14px] leading-[1.55] text-muted">
                  {projects.length === 0
                    ? "Create a project, import a CSV of questions and responses, and write a rubric. GraderKit scores each answer with the judge model you choose."
                    : "Start a new judge run when your data and rubric are ready. Progress, scores and human ratings stay on this machine."}
                </p>
                <RouteStrip
                  className="mt-6"
                  stops={[
                    { label: "Queue", detail: "Cases to score", state: "todo" },
                    { label: "Judge", detail: "Scores and labels", state: "todo" },
                    { label: "Review", detail: "Your ratings", state: "todo" },
                  ]}
                />
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Button variant="primary" onClick={openNewRun}>
                    {projects.length > 0 ? "New run" : "New project"}
                  </Button>
                  {selectedProject ? (
                    <Link
                      href={`/projects/${selectedProject.id}`}
                      className={buttonClasses({ variant: "secondary" })}
                    >
                      Open project
                    </Link>
                  ) : null}
                </div>
              </section>
            )}

            <section className="gk-panel flex min-w-0 flex-col p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
                    Needs a human look
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-[1.4] text-muted">
                    {heroRun
                      ? "Lowest judge scores in the active run."
                      : "The queue fills while a run is judging."}
                  </p>
                </div>
                <span className="flex shrink-0 items-baseline gap-1.5">
                  <span className="gk-tabular text-[27px] font-bold leading-none tracking-[-0.03em] text-ink">
                    {heroStats
                      ? formatNumber(heroFailed + heroCompleted - heroRated)
                      : "-"}
                  </span>
                  <span className="text-[12px] text-muted">open</span>
                </span>
              </div>

              {heroRun ? (
                reviewQuery.isLoading ? (
                  <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
                    {[0, 1, 2].map((item) => (
                      <div key={item} className="flex items-center gap-3 border-t border-hairline pt-3.5">
                        <Skeleton className="size-9 rounded-[11px]" />
                        <div className="flex-1">
                          <Skeleton className="h-3.5 w-3/4" />
                          <Skeleton className="mt-2 h-3 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : reviewQuery.isError ? (
                  <div className="mt-4 rounded-[14px] border border-danger/25 bg-danger-soft p-3.5 text-[12.5px] text-ink-soft">
                    <p className="font-semibold text-danger">The queue did not load.</p>
                    <p className="mt-1">{describeError(reviewQuery.error)}</p>
                  </div>
                ) : queueItems.length === 0 ? (
                  <p className="mt-5 flex-1 border-t border-hairline pt-4 text-[13.5px] leading-[1.55] text-muted">
                    No scored judgments yet. The lowest scores will appear here as the
                    worker finishes cases.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-1 flex-col">
                    {queueItems.map((judgment) => {
                      const row = judgment.case?.row_index ?? judgment.case_id;
                      const score = judgment.score ?? 0;
                      return (
                        <li key={judgment.id} className="border-t border-hairline first:border-t-0">
                          <Link
                            href={`/projects/${heroRun.project_id}/runs/${heroRun.id}?sort=score&order=asc&case=${judgment.case_id}`}
                            className="group flex items-center gap-3 rounded-[10px] py-3.5 transition-colors duration-150 ease-ui hover:bg-row-hover"
                          >
                            <span
                              className={cx(
                                "gk-tabular grid size-9 shrink-0 place-items-center rounded-[11px] text-[12px] font-bold",
                                score < 0.5
                                  ? "bg-danger-soft text-danger"
                                  : "bg-gold-soft text-gold-ink",
                              )}
                            >
                              {padNumber(row, 3)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-semibold leading-[1.35] text-ink">
                                {judgment.case?.question ?? `Case ${judgment.case_id}`}
                              </span>
                              <span className="gk-tabular mt-0.5 block truncate text-[12px] leading-[1.4] text-muted">
                                Judge {formatScore(judgment.score)}
                                {judgment.label ? ` · ${judgment.label}` : ""}
                              </span>
                            </span>
                            <ChevronRightIcon
                              size={17}
                              className="shrink-0 text-card-border-hover transition-transform duration-150 ease-ui group-hover:translate-x-0.5 group-hover:text-accent"
                            />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : (
                <p className="mt-4 flex-1 border-t border-hairline pt-4 text-[13.5px] leading-[1.55] text-muted">
                  {projects.length === 0
                    ? "Once you start scoring, the cases that need your judgment gather here."
                    : "No run is judging right now. Start a run to fill the review queue with its lowest scores."}
                </p>
              )}

              {heroRun ? (
                <Link
                  href={`/projects/${heroRun.project_id}/runs/${heroRun.id}`}
                  className="mt-3 inline-flex min-h-11 items-center justify-between gap-2 border-t border-hairline pt-3.5 text-[13.5px] font-semibold text-accent underline-offset-4 hover:underline"
                >
                  Open run {heroRun.id}
                  <ChevronRightIcon size={16} />
                </Link>
              ) : null}
            </section>
          </div>

          <section className="gk-panel grid grid-cols-2 gap-y-5 px-5 py-5 sm:grid-cols-4 sm:px-6">
            {[
              { value: formatNumber(projects.length), label: "Projects" },
              { value: formatNumber(totalCases), label: "Cases" },
              { value: formatNumber(totalRuns), label: "Judge runs" },
              { value: formatNumber(completedRuns), label: "Completed runs" },
            ].map((metric, index) => (
              <div
                key={metric.label}
                className={cx(
                  "px-1 sm:px-5",
                  index > 0 ? "sm:border-l sm:border-hairline" : "",
                )}
              >
                <p className="gk-tabular text-[26px] font-bold leading-none tracking-[-0.03em] text-ink sm:text-[28px]">
                  {metric.value}
                </p>
                <p className="mt-2 text-[12.5px] font-medium leading-[1.3] text-muted">
                  {metric.label}
                </p>
              </div>
            ))}
          </section>

          {showChecklist ? (
            <section className="gk-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
                    Setup checklist
                  </h2>
                  <p className="mt-1 text-[13px] leading-[1.5] text-muted">
                    Five steps from a fresh vault to your first scored run.
                  </p>
                </div>
                <span className="gk-tabular rounded-[9px] bg-gold-soft px-2.5 py-1 text-[12px] font-semibold text-gold-ink">
                  {5 - remainingSteps} of 5 done
                </span>
              </div>
              <ol className="mt-4">
                {checklist.map((item) => (
                  <li
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline py-3 first:border-t-0 first:pt-1"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={cx(
                          "grid size-6 shrink-0 place-items-center rounded-[8px] border",
                          item.done
                            ? "border-success/25 bg-success-soft text-success"
                            : "border-line-strong bg-surface text-transparent",
                        )}
                      >
                        <CheckIcon size={13} />
                      </span>
                      <span
                        className={cx(
                          "text-[14px] leading-[1.45]",
                          item.done ? "text-muted" : "font-medium text-ink",
                        )}
                      >
                        {item.label}
                        {item.done ? <span className="sr-only"> (done)</span> : null}
                      </span>
                    </span>
                    {!item.done ? (
                      item.href ? (
                        <Link
                          href={item.href}
                          className="inline-flex min-h-9 items-center rounded-[9px] px-2 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
                        >
                          {item.linkLabel}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={item.onAction}
                          className="inline-flex min-h-9 items-center rounded-[9px] px-2 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
                        >
                          {item.linkLabel}
                        </button>
                      )
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="flex flex-col gap-4">
            <SectionHeading
              title="Recent runs"
              description="The newest judge runs across all projects."
              action={
                selectedProject ? (
                  <Link
                    href={`/projects/${selectedProject.id}/runs`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-1 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    All runs
                    <ChevronRightIcon size={15} />
                  </Link>
                ) : null
              }
            />
            <DataTable
              data={recentRuns}
              columns={columns}
              rowId={(run) => String(run.id)}
              caption="Recent judge runs across all projects"
              total={recentRuns.length}
              page={1}
              limit={6}
              pages={1}
              onPageChange={() => undefined}
              onLimitChange={() => undefined}
              loading={loading}
              error={
                hasError
                  ? { message: describeError(error), nextStep: errorNextStep(error) }
                  : null
              }
              onRowClick={(run) =>
                router.push(`/projects/${run.project_id}/runs/${run.id}`)
              }
              hidePagination
              itemLabel="runs"
              mobilePrimaryColumnId="run"
              empty={
                <EmptyState
                  kicker="No runs yet"
                  message="Start a run when your project data and rubric are ready."
                  action={
                    projects.length > 0 ? (
                      <Button variant="primary" onClick={openNewRun}>
                        New run
                      </Button>
                    ) : (
                      <Button variant="primary" onClick={() => setCreateOpen(true)}>
                        New project
                      </Button>
                    )
                  }
                />
              }
            />
          </section>
        </>
      )}

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(project) => {
          toast({ title: "Opening the new project." });
          router.push(`/projects/${project.id}`);
        }}
      />
      {runDialogProject ? (
        <NewRunDialog
          project={runDialogProject}
          open={runDialogProject !== null}
          onClose={() => setRunDialogProject(null)}
          onCreated={(runId) => {
            router.push(`/projects/${runDialogProject.id}/runs/${runId}`);
          }}
        />
      ) : null}
    </div>
  );
}
