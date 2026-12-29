"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { PageHeader, SectionHeading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { RunStatusBadge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CheckIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { describeError, errorNextStep, type JudgeRun } from "@/lib/api/client";
import {
  cx,
  formatDateTime,
  formatNumber,
  formatScore,
  padNumber,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { listEvaluators } from "@/features/evaluators/api";
import { useKeys } from "@/features/providers/queries";
import { getRun, listRuns } from "@/features/runs/api";
import { useVault } from "@/features/vault/vault-context";

import { CreateProjectDialog } from "./project-dialogs";
import { useProjects } from "../queries";

type RecentRun = JudgeRun & { projectName: string };

function MetricCell({
  value,
  label,
  loading,
}: {
  value: number | string;
  label: string;
  loading?: boolean;
}) {
  return (
    <div className="bg-surface p-5">
      {loading ? (
        <Skeleton className="h-9 w-24" />
      ) : (
        <p className="gk-tabular font-mono text-[40px] font-medium leading-none tracking-[-0.02em] text-ink">
          {value}
        </p>
      )}
      <p className="mt-2 font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
        {label}
      </p>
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
      enabled: !run.id ? false : true,
    })),
  });

  const loading =
    projectsQuery.isLoading || runsQueries.some((query) => query.isLoading);
  const hasError =
    projectsQuery.isError || runsQueries.some((query) => query.isError);
  const error = projectsQuery.error ?? runsQueries.find((query) => query.isError)?.error;

  const totalCases = projects.reduce((sum, project) => sum + project.case_count, 0);
  const totalRuns = projects.reduce((sum, project) => sum + project.run_count, 0);
  const completedRuns = allRuns.filter((run) => run.status === "completed").length;

  const firstProjectWithData =
    projects.find((project) => project.dataset_count > 0) ?? projects[0] ?? null;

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
      href: firstProjectWithData
        ? `/projects/${firstProjectWithData.id}/data/import`
        : undefined,
      linkLabel: "Import CSV",
    },
    {
      key: "run",
      label: "Start a judge run",
      done: projects.some((project) => project.run_count > 0),
      href: firstProjectWithData ? `/projects/${firstProjectWithData.id}/runs` : undefined,
      linkLabel: "Open runs",
    },
  ];
  const showChecklist =
    !loading && !hasError && checklist.some((item) => !item.done);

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

  const columns: DataTableColumn<RecentRun>[] = [
    {
      id: "run",
      header: "Run",
      cell: (run) => (
        <Link
          href={`/projects/${run.project_id}/runs/${run.id}`}
          onClick={(event) => event.stopPropagation()}
          className="gk-tabular inline-flex items-center border-b border-transparent font-mono text-[12px] uppercase tracking-[0.06em] text-accent transition-colors duration-150 ease-ui hover:border-accent"
        >
          Run {run.id}
        </Link>
      ),
    },
    {
      id: "project",
      header: "Project",
      cell: (run) => (
        <Link
          href={`/projects/${run.project_id}`}
          onClick={(event) => event.stopPropagation()}
          className="text-[14px] leading-[1.45] text-ink underline-offset-4 hover:text-accent hover:underline"
        >
          {run.projectName}
        </Link>
      ),
    },
    {
      id: "evaluator",
      header: "Evaluator",
      cell: (run) => (
        <span className="text-[14px] leading-[1.45] text-ink">
          {evaluatorName(run.project_id, run.evaluator_id)}
        </span>
      ),
    },
    {
      id: "judge-model",
      header: "Judge model",
      cell: (run) => (
        <span className="inline-flex max-w-[230px] items-center gap-1 font-mono text-[12px] leading-[1.4]">
          <span className="shrink-0 text-muted">
            {run.judge_provider ?? "model"} /
          </span>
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
      id: "mean-score",
      header: "Mean score",
      align: "right",
      cell: (run) => {
        const index = recentRuns.findIndex((item) => item.id === run.id);
        const detail = detailQueries[index]?.data;
        if (detailQueries[index]?.isLoading) {
          return <Skeleton className="ml-auto h-3 w-10" />;
        }
        return (
          <span className="gk-tabular font-mono text-[13px] text-ink">
            {formatScore(detail?.stats.mean_score)}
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

  const newProjectButton = (
    <Button variant="primary" onClick={() => setCreateOpen(true)}>
      New project
    </Button>
  );

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button size="small" variant="primary" onClick={() => setCreateOpen(true)}>
          New project
        </Button>
      </TopbarAction>
      <PageHeader
        kicker="Overview"
        title="Dashboard"
        description="Review workspace totals and the latest judge runs."
        actions={newProjectButton}
      />

      {hasError ? (
        <ErrorState
          message={describeError(error)}
          nextStep={errorNextStep(error)}
          onRetry={() => {
            void projectsQuery.refetch();
            runsQueries.forEach((query) => void query.refetch());
          }}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4">
            <MetricCell value={formatNumber(loading ? null : projects.length)} label="Projects" loading={loading} />
            <MetricCell value={formatNumber(loading ? null : totalCases)} label="Cases" loading={loading} />
            <MetricCell value={formatNumber(loading ? null : totalRuns)} label="Runs" loading={loading} />
            <MetricCell value={formatNumber(loading ? null : completedRuns)} label="Completed runs" loading={loading} />
          </div>

          {showChecklist ? (
            <section className="flex flex-col gap-4">
              <SectionHeading
                kicker="Getting started"
                title="Setup checklist"
                description="Complete these steps to score your first dataset."
              />
              <ol className="border border-hairline">
                {checklist.map((item) => (
                  <li
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3 last:border-b-0"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={cx(
                          "inline-flex size-4 items-center justify-center border",
                          item.done
                            ? "border-success bg-success-soft text-success"
                            : "border-card-border bg-surface",
                        )}
                      >
                        {item.done ? <CheckIcon size={11} /> : null}
                      </span>
                      <span
                        className={cx(
                          "text-[14px] leading-[1.45]",
                          item.done ? "text-muted" : "text-ink",
                        )}
                      >
                        {item.label}
                      </span>
                    </span>
                    {!item.done ? (
                      item.href ? (
                        <Link
                          href={item.href}
                          className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
                        >
                          {item.linkLabel}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={item.onAction}
                          className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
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
              kicker="Latest activity"
              title="Recent runs"
              description="The newest judge runs across all projects."
              action={
                <Link
                  href="/projects"
                  className={buttonClasses({ variant: "secondary", size: "small" })}
                >
                  View projects
                </Link>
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
              onRowClick={(run) => router.push(`/projects/${run.project_id}/runs/${run.id}`)}
              hidePagination
              itemLabel="RUNS"
              empty={
                <EmptyState
                  kicker="No runs yet"
                  message="Start a run when your project data is ready."
                  action={
                    <Link
                      href="/projects"
                      className={buttonClasses({ variant: "primary", size: "default" })}
                    >
                      Open projects
                    </Link>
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
    </div>
  );
}
