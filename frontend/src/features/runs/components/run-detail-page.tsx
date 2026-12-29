"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  parseAsInteger,
  parseAsString,
  useQueryState,
} from "nuqs";
import { useEffect, useMemo, useState } from "react";

import { PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { JudgmentStatusBadge, RunStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Select } from "@/components/ui/form-controls";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ResumeIcon,
  SearchIcon,
  StopIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { RunProgress } from "@/components/ui/progress-bar";
import { DataTable, type DataTableColumn, type SortState } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  isNotFound,
  type JudgeRunDetail,
  type Judgment,
  type JudgmentListParams,
} from "@/lib/api/client";
import { downloadTextFile } from "@/lib/download";
import {
  formatDateTime,
  formatScore,
  formatTime,
  isActiveRunStatus,
  padNumber,
} from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useEvaluators } from "@/features/evaluators/queries";

import { exportRun } from "../api";
import {
  useCancelRun,
  useDeleteRun,
  useJudgments,
  useResumeRun,
  useRun,
} from "../queries";
import { CaseInspector } from "@/features/datasets/components/case-inspector";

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

function MetricCell({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-surface p-5">
      <p className="gk-tabular font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-ink md:text-[32px]">
        {value}
      </p>
      <p className="mt-2 font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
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
  const evaluatorName = evaluator?.name ?? `Evaluator ${padNumber(run?.evaluator_id ?? 0, 2)}`;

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
      toast({ title: "Export is ready.", description: "The browser downloaded the CSV file." });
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
      cell: (judgment) => (
        <span className="gk-tabular font-mono text-[12px] text-muted">
          {judgmentCase(judgment).row_index}
        </span>
      ),
      className: "w-16",
    },
    {
      id: "question",
      header: "Question",
      cell: (judgment) => (
        <p className="line-clamp-2 max-w-[240px] text-[14px] leading-[1.45] text-ink">
          {judgmentCase(judgment).question}
        </p>
      ),
    },
    {
      id: "response",
      header: "Response",
      cell: (judgment) => (
        <p className="line-clamp-2 max-w-[240px] text-[14px] leading-[1.45] text-ink-soft">
          {judgmentCase(judgment).ai_response}
        </p>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (judgment) => <JudgmentStatusBadge status={judgment.status} />,
    },
    {
      id: "score",
      header: "Score",
      align: "right",
      sortKey: "score",
      cell: (judgment) => (
        <span className="gk-tabular font-mono text-[13px] text-ink">
          {formatScore(judgment.score)}
        </span>
      ),
    },
    {
      id: "label",
      header: "Label",
      cell: (judgment) => (
        <span className="whitespace-nowrap text-[13px] leading-[1.45] text-ink-soft">
          {judgment.label ?? "-"}
        </span>
      ),
    },
    {
      id: "human",
      header: "Human rating",
      align: "right",
      cell: (judgment) =>
        judgment.human_score !== null && judgment.human_score !== undefined ? (
          <span className="flex flex-col items-end gap-0.5">
            <span className="gk-tabular font-mono text-[13px] text-ink">
              {formatScore(judgment.human_score)}
            </span>
            {judgment.human_label ? (
              <span className="text-[11px] leading-[1.3] text-muted">
                {judgment.human_label}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">-</span>
        ),
    },
  ];

  if (runQuery.isLoading) {
    return <PageLoading />;
  }

  if (runQuery.isError && isNotFound(runQuery.error)) {
    return (
      <div className="flex flex-col gap-8">
        <div className="border-b border-hairline pb-6">
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
            Not found
          </p>
          <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
            This run does not exist.
          </h1>
          <p className="mt-2 text-[15px] leading-[1.6] text-ink-soft">
            Check the run ID or return to the run list.
          </p>
        </div>
        <div>
          <Link
            href={`/projects/${projectId}/runs`}
            className={buttonClasses({ variant: "primary" })}
          >
            Back to runs
          </Link>
        </div>
      </div>
    );
  }

  if (runQuery.isError || !run) {
    return (
      <div className="flex flex-col gap-8">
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
  const activeRun = active;
  const integratedRun: JudgeRunDetail = run;
  const hasFilters = Boolean(safeStatus || qValue);
  const updatedLabel =
    active && runQuery.dataUpdatedAt
      ? `Updated ${formatTime(new Date(runQuery.dataUpdatedAt).toISOString())}`
      : null;

  const headerActions = (
    <>
      <Button variant="secondary" pending={exporting} onClick={() => void handleExport()}>
        Export CSV
      </Button>
      {activeRun ? (
        <Button
          variant="secondary"
          pending={cancelMutation.isPending}
          onClick={handleCancelRun}
        >
          <StopIcon size={13} />
          Cancel
        </Button>
      ) : null}
      {run.status === "interrupted" ? (
        <Button
          variant="primary"
          pending={resumeMutation.isPending}
          onClick={handleResumeRun}
        >
          <ResumeIcon size={13} />
          Resume
        </Button>
      ) : null}
      {!activeRun ? (
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>
          <TrashIcon size={13} />
          Delete
        </Button>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>{headerActions}</TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Run ${runId}`}
        title={`${evaluatorName} / ${integratedRun.judge_model}`}
        actions={headerActions}
      />

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <RunStatusBadge status={run.status} />
          <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            Run {run.id}
          </span>
          <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            Created {formatDateTime(run.created_at)}
          </span>
          {run.started_at ? (
            <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              Started {formatDateTime(run.started_at)}
            </span>
          ) : null}
          {run.finished_at ? (
            <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              Finished {formatDateTime(run.finished_at)}
            </span>
          ) : null}
          <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            Temp {run.temperature}
          </span>
        </div>
        {run.error ? (
          <p className="text-[13px] leading-[1.5] text-danger">{run.error}</p>
        ) : null}
      </div>

      {activeRun ? (
        <div className="border border-hairline p-4">
          <p className="mb-3 font-mono text-[10px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
            Progress
          </p>
          <RunProgress
            completed={stats.completed_items}
            failed={stats.failed_items}
            total={stats.total_items}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4 lg:grid-cols-5">
        <MetricCell value={formatScore(stats.mean_score)} label="Mean score" />
        <MetricCell value={String(stats.completed_items)} label="Completed" />
        <MetricCell value={String(stats.failed_items)} label="Failed" />
        <MetricCell value={String(humanRated)} label="Human rated" />
        {humanRated > 0 ? (
          <MetricCell value={formatScore(stats.human_mean_abs_diff)} label="Human mean gap" />
        ) : null}
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5 sm:w-44">
              <label
                htmlFor="judgment-status"
                className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted"
              >
                Status
              </label>
              <Select
                id="judgment-status"
                value={safeStatus}
                onChange={(event) => {
                  void setStatusFilter(event.target.value || null);
                  void setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 sm:w-72">
              <label
                htmlFor="judgment-search"
                className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted"
              >
                Search
              </label>
              <div className="relative">
                <SearchIcon
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  id="judgment-search"
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Search judgments"
                  className="h-9 w-full rounded-lg border border-card-border bg-surface pl-9 pr-3 text-[13px] text-ink transition-colors duration-150 ease-ui placeholder:text-muted hover:border-card-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <p className="gk-tabular pb-2 font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
              {total} judgments
            </p>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="judgment-sort"
                className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted"
              >
                Sort
              </label>
              <div className="flex items-center gap-2">
                <Select
                  id="judgment-sort"
                  wrapperClassName="w-32"
                  value={safeSort}
                  onChange={(event) => {
                    void setSortValue(event.target.value);
                    void setPage(1);
                  }}
                >
                  {VALID_SORTS.map((value) => (
                    <option key={value} value={value}>
                      {SORT_LABELS[value]}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={safeOrder === "asc" ? "Sort descending" : "Sort ascending"}
                  onClick={() => {
                    void setOrder(safeOrder === "asc" ? "desc" : "asc");
                    void setPage(1);
                  }}
                >
                  {safeOrder === "asc" ? <ArrowUpIcon size={14} /> : <ArrowDownIcon size={14} />}
                </Button>
              </div>
            </div>
            {updatedLabel ? (
              <p
                aria-live="polite"
                className="gk-tabular pb-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted"
              >
                {updatedLabel}
              </p>
            ) : null}
          </div>
        </div>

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
                message="The run has no judgments. Start a new run when the data is ready."
              />
            )
          }
          itemLabel="JUDGMENTS"
          mobilePrimaryColumnId="question"
          onRowClick={(judgment) => {
            setSelectedJudgmentId(judgment.id);
            void setOpenCaseId(judgmentCase(judgment).case_id);
          }}
        />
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
        <div className="flex flex-wrap items-center gap-2">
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
