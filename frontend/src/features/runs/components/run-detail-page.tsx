"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { useEffect, useMemo, useState } from "react";

import {
  MissingResource,
  PageHeader,
  PageLoading,
} from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Select } from "@/components/ui/form-controls";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleCheckIcon,
  DownloadIcon,
  ResumeIcon,
  StopIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { RouteStrip, type RouteStop } from "@/components/ui/route-strip";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable, type DataTableColumn, type SortState } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  isNotFound,
  type Judgment,
  type JudgmentListParams,
} from "@/lib/api/client";
import { downloadTextFile } from "@/lib/download";
import {
  cx,
  formatDateTime,
  formatNumber,
  formatScore,
  formatTime,
  isActiveRunStatus,
  padNumber,
  providerLabel,
} from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useEvaluators } from "@/features/evaluators/queries";
import { CaseInspector } from "@/features/datasets/components/case-inspector";

import { exportRun } from "../api";
import {
  useCancelRun,
  useDeleteRun,
  useJudgments,
  useResumeRun,
  useRun,
} from "../queries";

const VALID_SORTS = ["row_index", "score", "created_at"] as const;
const VALID_STATUSES = ["pending", "completed", "failed", "skipped"] as const;
const urlOptions = { history: "replace" as const };

const SORT_LABELS: Record<string, string> = {
  row_index: "Row",
  score: "Score",
  created_at: "Time",
};

function judgmentCase(judgment: Judgment) {
  return (
    judgment.case ?? {
      case_id: judgment.case_id,
      external_id: null,
      row_index: 0,
      question: "This case is not available.",
      ai_response: "",
      system_prompt: null,
    }
  );
}

function labelTone(score: number): string {
  if (score >= 0.75) {
    return "text-success";
  }
  if (score >= 0.5) {
    return "text-gold-ink";
  }
  return "text-danger";
}

function JudgeScoreCell({ judgment }: { judgment: Judgment }) {
  if (judgment.status === "completed" && judgment.score !== null && judgment.score !== undefined) {
    const numeric = Math.min(1, Math.max(0, judgment.score));
    return (
      <span className="inline-flex flex-col gap-1.5">
        <span className="inline-flex items-center gap-2.5">
          <span className="gk-tabular text-[13.5px] font-bold leading-none text-ink">
            {formatScore(judgment.score)}
          </span>
          <span
            aria-hidden="true"
            className="block h-1.5 w-12 overflow-hidden rounded-[4px] bg-[#e8dfd2]"
          >
            <span
              className="block h-full rounded-[4px] bg-accent"
              style={{ width: `${numeric * 100}%` }}
            />
          </span>
        </span>
        {judgment.label ? (
          <span
            className={cx(
              "text-[12px] font-semibold leading-[1.3]",
              labelTone(numeric),
            )}
          >
            {judgment.label}
          </span>
        ) : null}
      </span>
    );
  }
  if (judgment.status === "failed") {
    return (
      <span className="inline-flex flex-col gap-0.5">
        <span className="text-[12.5px] font-semibold leading-[1.35] text-danger">
          No score
        </span>
        <span className="text-[12px] leading-[1.3] text-muted">Judge failed</span>
      </span>
    );
  }
  return (
    <span className="text-[12.5px] font-medium capitalize text-muted">
      {judgment.status}
    </span>
  );
}

function Stat({
  value,
  label,
  main = false,
}: {
  value: string;
  label: string;
  main?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p
        className={cx(
          "gk-tabular font-bold leading-[1.15] tracking-[-0.02em] text-ink",
          main ? "text-[27px] sm:text-[29px]" : "text-[21px] sm:text-[22px]",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[12px] font-medium leading-[1.3] text-muted">
        {label}
      </p>
    </div>
  );
}

export function RunDetailPage({
  projectId,
  runId,
}: {
  projectId: number;
  runId: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const runQuery = useRun(runId);
  const evaluatorsQuery = useEvaluators(projectId);
  const cancelMutation = useCancelRun(projectId, runId);
  const resumeMutation = useResumeRun(projectId, runId);
  const deleteMutation = useDeleteRun(projectId);

  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    parseAsString.withDefault("").withOptions(urlOptions),
  );
  const [qValue, setQValue] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions(urlOptions),
  );
  const [page, setPage] = useQueryState(
    "page",
    parseAsInteger.withDefault(1).withOptions(urlOptions),
  );
  const [limit, setLimit] = useQueryState(
    "limit",
    parseAsInteger.withDefault(25).withOptions(urlOptions),
  );
  const [sortValue, setSortValue] = useQueryState(
    "sort",
    parseAsString.withDefault("row_index").withOptions(urlOptions),
  );
  const [order, setOrder] = useQueryState(
    "order",
    parseAsString.withDefault("asc").withOptions(urlOptions),
  );
  const [openCaseId, setOpenCaseId] = useQueryState(
    "case",
    parseAsInteger.withOptions(urlOptions),
  );
  const [, setTab] = useQueryState("tab", parseAsString.withOptions(urlOptions));

  const [searchText, setSearchText] = useState(qValue);
  const debouncedSearch = useDebouncedValue(searchText, 300);
  const [selectedJudgmentId, setSelectedJudgmentId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const run = runQuery.data ?? null;
  const active = run ? isActiveRunStatus(run.status) : false;

  const safePage = page >= 1 ? page : 1;
  const safeLimit = limit === 25 || limit === 50 || limit === 100 ? limit : 25;
  const safeSort = (VALID_SORTS as readonly string[]).includes(sortValue)
    ? (sortValue as (typeof VALID_SORTS)[number])
    : "row_index";
  const safeOrder: "asc" | "desc" = order === "desc" ? "desc" : "asc";
  const safeStatus = (VALID_STATUSES as readonly string[]).includes(statusFilter)
    ? (statusFilter as (typeof VALID_STATUSES)[number])
    : "";

  useEffect(() => {
    if (debouncedSearch !== qValue) {
      void setQValue(debouncedSearch === "" ? null : debouncedSearch);
      void setPage(1);
    }
  }, [debouncedSearch, qValue, setQValue, setPage]);

  const params = useMemo<JudgmentListParams>(
    () => ({
      status: safeStatus || undefined,
      q: qValue || undefined,
      page: safePage,
      limit: safeLimit,
      sort: safeSort,
      order: safeOrder,
    }),
    [safeStatus, qValue, safePage, safeLimit, safeSort, safeOrder],
  );

  const judgmentsQuery = useJudgments(runId, params, active);

  const evaluator = evaluatorsQuery.data?.find(
    (item) => item.id === run?.evaluator_id,
  );
  const evaluatorName =
    evaluator?.name ?? `Evaluator ${padNumber(run?.evaluator_id ?? 0, 2)}`;

  const items = useMemo(() => judgmentsQuery.data?.items ?? [], [judgmentsQuery.data]);
  const total = judgmentsQuery.data?.total ?? 0;
  const pages = judgmentsQuery.data?.pages ?? 0;

  const activeJudgment: Judgment | null = useMemo(() => {
    if (selectedJudgmentId !== null) {
      const match = items.find((item) => item.id === selectedJudgmentId);
      if (match) {
        return match;
      }
    }
    if (openCaseId !== null) {
      return items.find((item) => item.case_id === openCaseId) ?? null;
    }
    return null;
  }, [items, selectedJudgmentId, openCaseId]);

  function closeInspector() {
    setSelectedJudgmentId(null);
    void setOpenCaseId(null);
    void setTab(null);
  }

  async function handleExport() {
    setExporting(true);
    try {
      const text = await exportRun(runId);
      downloadTextFile(text, `run-${runId}-judgments.csv`);
      toast({
        title: "Export is ready.",
        description: "The browser downloaded the CSV file.",
      });
    } catch (error) {
      toast({
        title: "The export failed.",
        description: describeError(error),
        tone: "danger",
      });
    } finally {
      setExporting(false);
    }
  }

  function handleCancelRun() {
    cancelMutation.mutate(undefined, {
      onSuccess: () => toast({ title: "The run is cancelled." }),
      onError: (error) =>
        toast({
          title: "The run was not cancelled.",
          description: describeError(error),
          tone: "danger",
        }),
    });
  }

  function handleResumeRun() {
    resumeMutation.mutate(undefined, {
      onSuccess: () => toast({ title: "The run is running again." }),
      onError: (error) =>
        toast({
          title: "The run was not resumed.",
          description: describeError(error),
          tone: "danger",
        }),
    });
  }

  function handleDeleteRun() {
    deleteMutation.mutate(runId, {
      onSuccess: () => {
        toast({ title: "Run deleted." });
        setDeleteOpen(false);
        router.push(`/projects/${projectId}/runs`);
      },
      onError: (error) => {
        toast({
          title: "The run was not deleted.",
          description: describeError(error),
          tone: "danger",
        });
        setDeleteOpen(false);
      },
    });
  }

  function clearFilters() {
    setSearchText("");
    void setQValue(null);
    void setStatusFilter(null);
    void setPage(1);
  }

  const columns: DataTableColumn<Judgment>[] = [
    {
      id: "row",
      header: "#",
      align: "right",
      sortKey: "row_index",
      mobile: false,
      className: "w-16",
      cell: (judgment) => (
        <span className="gk-tabular text-[12px] font-medium text-muted">
          {padNumber(judgmentCase(judgment).row_index, 3)}
        </span>
      ),
    },
    {
      id: "question",
      header: "Case",
      cell: (judgment) => {
        const item = judgmentCase(judgment);
        return (
          <div className="min-w-0 max-w-[440px]">
            <p className="line-clamp-1 text-[13.5px] font-semibold leading-[1.4] text-ink">
              {item.question}
            </p>
            <p className="mt-0.5 line-clamp-1 text-[12.5px] leading-[1.45] text-muted">
              {item.ai_response || "No response text is stored for this case."}
            </p>
          </div>
        );
      },
    },
    {
      id: "score",
      header: "Score and rubric",
      sortKey: "score",
      cell: (judgment) => <JudgeScoreCell judgment={judgment} />,
    },
    {
      id: "human",
      header: "Human",
      cell: (judgment) =>
        judgment.human_score !== null && judgment.human_score !== undefined ? (
          <span className="inline-flex flex-col gap-0.5">
            <span className="gk-tabular text-[13px] font-bold leading-[1.3] text-ink">
              {formatScore(judgment.human_score)}
            </span>
            {judgment.human_label ? (
              <span className="text-[11.5px] leading-[1.3] text-muted">
                {judgment.human_label}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-[12.5px] text-muted">Not rated</span>
        ),
    },
  ];

  if (runQuery.isLoading) {
    return <PageLoading />;
  }

  if (runQuery.isError && isNotFound(runQuery.error)) {
    return (
      <MissingResource
        kicker="Not found"
        title="This run does not exist."
        description="Check the run ID or return to the run list."
        href={`/projects/${projectId}/runs`}
        linkLabel="Back to runs"
      />
    );
  }

  if (runQuery.isError || !run) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Run" title="Run" />
        <ErrorState
          message={describeError(runQuery.error)}
          nextStep={errorNextStep(runQuery.error)}
          onRetry={() => void runQuery.refetch()}
        />
      </div>
    );
  }

  const stats = run.stats;
  const humanRated = stats.human_rated_items ?? 0;
  const scored = stats.completed_items + stats.failed_items;
  const hasFilters = Boolean(safeStatus || qValue);
  const updatedLabel =
    active && runQuery.dataUpdatedAt
      ? `Updated ${formatTime(new Date(runQuery.dataUpdatedAt).toISOString())}`
      : null;

  const parsedCount = stats.total_items;
  const allDone = parsedCount > 0 && scored >= parsedCount;
  const started = Boolean(run.started_at) || scored > 0;

  const stops: RouteStop[] = [
    {
      label: "Queued",
      detail: `${formatNumber(stats.total_items)} responses`,
      state: started ? "done" : "current",
    },
    {
      label: "Judged",
      detail: `${formatNumber(scored)} scored`,
      state: allDone ? "done" : started ? "current" : "todo",
    },
    {
      label: "Reviewed",
      detail:
        humanRated > 0
          ? `${formatNumber(humanRated)} human rated`
          : "Awaiting your ratings",
      state: allDone ? "current" : "todo",
    },
  ];

  const headerActions = (
    <>
      <Button
        variant="secondary"
        pending={exporting}
        onClick={() => void handleExport()}
      >
        <DownloadIcon size={15} />
        Export CSV
      </Button>
      {active ? (
        <Button
          variant="secondary"
          pending={cancelMutation.isPending}
          onClick={handleCancelRun}
        >
          <StopIcon size={13} />
          Cancel run
        </Button>
      ) : null}
      {run.status === "interrupted" ? (
        <Button
          variant="primary"
          pending={resumeMutation.isPending}
          onClick={handleResumeRun}
        >
          <ResumeIcon size={14} />
          Resume run
        </Button>
      ) : null}
      {!active ? (
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>
          <TrashIcon size={14} />
          Delete
        </Button>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <TopbarAction>{headerActions}</TopbarAction>
      <div>
        <PageHeader
          kicker={`Run ${run.id}`}
          title={evaluatorName}
          actions={headerActions}
        />
        <div className="-mt-2 flex flex-col gap-2.5 md:-mt-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] leading-[1.4] text-muted">
            <RunStatusBadge status={run.status} />
            <span className="font-mono text-[12px] text-ink-soft">
              {providerLabel(run.judge_provider)} / {run.judge_model}
            </span>
            <span className="hidden text-card-border-hover sm:inline" aria-hidden="true">
              •
            </span>
            <span>Created {formatDateTime(run.created_at)}</span>
            {run.started_at ? (
              <span>Started {formatDateTime(run.started_at)}</span>
            ) : null}
            {run.finished_at ? (
              <span>Finished {formatDateTime(run.finished_at)}</span>
            ) : null}
            <span>Temperature {run.temperature}</span>
          </div>
          {run.error ? (
            <p
              role="alert"
              className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-[1.5] text-danger"
            >
              {run.error}
            </p>
          ) : null}
        </div>
      </div>

      <section className="gk-panel grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center">
        <div className="min-w-0">
          <RouteStrip stops={stops} />
        </div>
        <div
          className={cx(
            "grid gap-4 border-t border-hairline pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0",
            humanRated > 0
              ? "grid-cols-2 sm:grid-cols-5"
              : "grid-cols-2 sm:grid-cols-4",
          )}
        >
          <Stat value={formatScore(stats.mean_score)} label="Mean score" main />
          <Stat value={formatNumber(stats.completed_items)} label="Completed" />
          <Stat value={formatNumber(stats.failed_items)} label="Failed" />
          <Stat value={formatNumber(humanRated)} label="Human rated" />
          {humanRated > 0 ? (
            <Stat
              value={formatScore(stats.human_mean_abs_diff)}
              label="Human mean gap"
            />
          ) : null}
        </div>
      </section>

      <section className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <Tabs
            ariaLabel="Judgment status"
            tabs={[
              { id: "", label: `All ${formatNumber(stats.total_items)}` },
              { id: "completed", label: `Completed ${formatNumber(stats.completed_items)}` },
              { id: "failed", label: `Failed ${formatNumber(stats.failed_items)}` },
              { id: "pending", label: `Pending ${formatNumber(stats.pending_items)}` },
            ]}
            value={safeStatus}
            onChange={(next) => {
              void setStatusFilter(next || null);
              void setPage(1);
            }}
            controlsPanels={false}
            className="self-start border-b-0"
          />
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchInput
              id="judgment-search"
              value={searchText}
              onChange={setSearchText}
              placeholder="Search questions and responses"
              className="w-full sm:w-[280px]"
            />
            <div className="flex items-center gap-2">
              <label htmlFor="judgment-sort" className="sr-only">
                Sort judgments
              </label>
              <Select
                id="judgment-sort"
                wrapperClassName="w-[136px]"
                value={safeSort}
                onChange={(event) => {
                  void setSortValue(event.target.value);
                  void setPage(1);
                }}
              >
                {VALID_SORTS.map((value) => (
                  <option key={value} value={value}>
                    Sort: {SORT_LABELS[value]}
                  </option>
                ))}
              </Select>
              <Button
                variant="secondary"
                size="icon"
                aria-label={safeOrder === "asc" ? "Sort descending" : "Sort ascending"}
                title={safeOrder === "asc" ? "Ascending" : "Descending"}
                onClick={() => {
                  void setOrder(safeOrder === "asc" ? "desc" : "asc");
                  void setPage(1);
                }}
              >
                {safeOrder === "asc" ? (
                  <ArrowUpIcon size={15} />
                ) : (
                  <ArrowDownIcon size={15} />
                )}
              </Button>
            </div>
          </div>
        </div>
        {updatedLabel ? (
          <p
            aria-live="polite"
            className="gk-tabular -mt-1 text-[12px] font-medium text-muted"
          >
            Live counts. {updatedLabel}.
          </p>
        ) : null}

        <DataTable
          data={items}
          columns={columns}
          rowId={(judgment) => String(judgment.id)}
          caption="Judgments of this run"
          total={total}
          page={safePage}
          limit={safeLimit}
          pages={pages}
          onPageChange={(next) => void setPage(next)}
          onLimitChange={(next) => {
            void setLimit(next);
            void setPage(1);
          }}
          sort={{ id: safeSort, desc: safeOrder === "desc" } satisfies SortState}
          onSortChange={(next) => {
            if (!next) {
              void setSortValue("row_index");
              void setOrder("asc");
            } else {
              void setSortValue(next.id);
              void setOrder(next.desc ? "desc" : "asc");
            }
            void setPage(1);
          }}
          loading={judgmentsQuery.isLoading && !judgmentsQuery.data}
          error={
            judgmentsQuery.isError
              ? {
                  message: describeError(judgmentsQuery.error),
                  nextStep: errorNextStep(judgmentsQuery.error),
                }
              : null
          }
          onRetry={() => void judgmentsQuery.refetch()}
          empty={
            hasFilters ? (
              <EmptyState
                kicker="No results"
                message="No judgment matches these filters."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                kicker="No judgments yet"
                message={
                  active
                    ? "Judgments appear here as the worker scores each case. This list refreshes on its own."
                    : "This run has no judgments. Start a new run when the data is ready."
                }
                action={
                  active ? undefined : (
                    <Link
                      href={`/projects/${projectId}/runs`}
                      className={buttonClasses({ variant: "secondary" })}
                    >
                      Back to runs
                    </Link>
                  )
                }
              />
            )
          }
          itemLabel="judgments"
          mobilePrimaryColumnId="question"
          onRowClick={(judgment) => {
            setSelectedJudgmentId(judgment.id);
            void setOpenCaseId(judgmentCase(judgment).case_id);
          }}
        />

        <p className="flex items-start gap-2.5 px-1 text-[12.5px] leading-[1.5] text-muted">
          <CircleCheckIcon size={16} className="mt-0.5 shrink-0 text-gold-ink" />
          <span>
            <span className="font-semibold text-ink-soft">Review mode.</span>{" "}
            Select a case to read the full response and judge explanation, then
            record your own rating.
          </span>
        </p>
      </section>

      <CaseInspector
        open={openCaseId !== null}
        onClose={closeInspector}
        caseId={openCaseId}
        projectId={projectId}
        judgment={activeJudgment}
        judgeModel={run.judge_model}
      />

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete run"
        description={`Delete run ${run.id}? This removes its judgments and scores.`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="danger"
            pending={deleteMutation.isPending}
            onClick={handleDeleteRun}
          >
            Delete run
          </Button>
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
