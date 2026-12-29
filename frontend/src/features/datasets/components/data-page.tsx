"use client";

import Link from "next/link";
import {
  parseAsInteger,
  parseAsString,
  useQueryState,
} from "nuqs";
import { useEffect, useMemo, useState } from "react";

import { PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { DensityToggle } from "@/components/ui/density-toggle";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/form-controls";
import { MoreHorizontalIcon, SearchIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DataTable,
  type DataTableColumn,
  type SortState,
} from "@/components/ui/table";
import { useTableDensity } from "@/components/ui/table-density";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  isNotFound,
  type Case,
  type CaseListParams,
} from "@/lib/api/client";
import { downloadTextFile } from "@/lib/download";
import { formatScore, padNumber } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";

import { exportDataset } from "../api";
import { useCases, useDatasets, useDeleteCase } from "../queries";
import { useRatings } from "@/features/ratings/queries";

import { CaseInspector } from "./case-inspector";

const VALID_SORTS = ["row_index", "question", "created_at", "updated_at"] as const;
type SortKey = (typeof VALID_SORTS)[number];

const urlOptions = { history: "replace" as const };

function HumanRatingCell({ caseId }: { caseId: number }) {
  const ratingsQuery = useRatings(caseId);
  if (ratingsQuery.isLoading) {
    return <Skeleton className="ml-auto h-3 w-8" />;
  }
  const latest = ratingsQuery.data?.[0];
  if (!latest || latest.score === null || latest.score === undefined) {
    return <span className="text-muted">-</span>;
  }
  return (
    <span
      className="gk-tabular font-mono text-[13px] text-ink"
      title={latest.label ?? undefined}
    >
      {formatScore(latest.score)}
    </span>
  );
}

export function DataPage({ projectId }: { projectId: number }) {
  const { toast } = useToast();
  const [density, setDensity] = useTableDensity();

  const [datasetId, setDatasetId] = useQueryState(
    "dataset",
    parseAsInteger.withOptions(urlOptions),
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
  const [exporting, setExporting] = useState(false);

  const safeLimit = limit === 25 || limit === 50 || limit === 100 ? limit : 25;
  const safePage = page >= 1 ? page : 1;
  const safeSort: SortKey = (VALID_SORTS as readonly string[]).includes(sortValue)
    ? (sortValue as SortKey)
    : "row_index";
  const safeOrder: "asc" | "desc" = order === "desc" ? "desc" : "asc";

  useEffect(() => {
    if (debouncedSearch !== qValue) {
      void setQValue(debouncedSearch === "" ? null : debouncedSearch);
      void setPage(1);
    }
  }, [debouncedSearch, qValue, setQValue, setPage]);

  const selectionKey = `${datasetId ?? ""}|${qValue}|${safePage}|${safeLimit}|${safeSort}|${safeOrder}`;
  const [selection, setSelection] = useState<{ key: string; ids: Set<string> }>({
    key: "",
    ids: new Set(),
  });
  const selectedIds = useMemo(
    () => (selection.key === selectionKey ? selection.ids : new Set<string>()),
    [selection, selectionKey],
  );

  const params = useMemo<CaseListParams>(
    () => ({
      dataset_id: datasetId ?? undefined,
      q: qValue || undefined,
      page: safePage,
      limit: safeLimit,
      sort: safeSort,
      order: safeOrder,
    }),
    [datasetId, qValue, safePage, safeLimit, safeSort, safeOrder],
  );

  const casesQuery = useCases(projectId, params);
  const datasetsQuery = useDatasets(projectId);
  const deleteCase = useDeleteCase(projectId);

  const datasets = datasetsQuery.data ?? [];
  const datasetName = (id: number) =>
    datasets.find((dataset) => dataset.id === id)?.name ?? `Dataset ${id}`;
  const total = casesQuery.data?.total ?? 0;
  const pages = casesQuery.data?.pages ?? 0;
  const rows = casesQuery.data?.items ?? [];

  const sortState: SortState = { id: safeSort, desc: safeOrder === "desc" };

  function changeSort(next: SortState) {
    if (!next) {
      void setSortValue("row_index");
      void setOrder("asc");
    } else {
      void setSortValue(next.id);
      void setOrder(next.desc ? "desc" : "asc");
    }
    void setPage(1);
  }

  async function handleExport() {
    if (!datasetId) {
      return;
    }
    setExporting(true);
    try {
      const text = await exportDataset(datasetId);
      const dataset = datasets.find((item) => item.id === datasetId);
      downloadTextFile(text, dataset?.source_filename ?? `dataset-${datasetId}-cases.csv`);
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

  function handleDeleteCase(caseItem: Case) {
    deleteCase.mutate(caseItem.id, {
      onSuccess: () => {
        toast({ title: "Case deleted." });
        if (openCaseId === caseItem.id) {
          closeInspector();
        }
      },
      onError: (error) => {
        toast({
          title: "The case was not deleted.",
          description: describeError(error),
          tone: "danger",
        });
      },
    });
  }

  function closeInspector() {
    void setOpenCaseId(null);
    void setTab(null);
  }

  function clearFilters() {
    setSearchText("");
    void setQValue(null);
    void setDatasetId(null);
    void setPage(1);
  }

  const columns: DataTableColumn<Case>[] = [
    {
      id: "row",
      header: "#",
      align: "right",
      sortKey: "row_index",
      cell: (caseItem) => (
        <span className="gk-tabular font-mono text-[12px] text-muted">
          {caseItem.row_index}
        </span>
      ),
      className: "w-16",
    },
    {
      id: "question",
      header: "Question",
      sortKey: "question",
      cell: (caseItem) => (
        <p className="line-clamp-2 max-w-[420px] text-[14px] leading-[1.45] text-ink">
          {caseItem.question}
        </p>
      ),
    },
    {
      id: "response",
      header: "Response",
      cell: (caseItem) => (
        <p className="line-clamp-2 max-w-[420px] text-[14px] leading-[1.45] text-ink-soft">
          {caseItem.ai_response}
        </p>
      ),
    },
    {
      id: "dataset",
      header: "Dataset",
      cell: (caseItem) => (
        <span className="whitespace-nowrap text-[13px] text-ink-soft">
          {datasetName(caseItem.dataset_id)}
        </span>
      ),
    },
    {
      id: "human",
      header: "Human rating",
      align: "right",
      cell: (caseItem) => <HumanRatingCell caseId={caseItem.id} />,
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: false,
      cell: (caseItem) => (
        <div className="flex justify-end">
          <DropdownMenu
            label={`Actions for case ${caseItem.row_index}`}
            trigger={<MoreHorizontalIcon size={16} />}
            items={[
              {
                id: "open",
                label: "Open case",
                onSelect: () => void setOpenCaseId(caseItem.id),
              },
              {
                id: "delete",
                label: "Delete case",
                danger: true,
                onSelect: () => handleDeleteCase(caseItem),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  if (casesQuery.isError && isNotFound(casesQuery.error)) {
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

  if (casesQuery.isLoading && !casesQuery.data) {
    return <PageLoading />;
  }

  const hasFilters = Boolean(datasetId || qValue);

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button
          variant="secondary"
          size="small"
          pending={exporting}
          disabled={!datasetId}
          onClick={() => void handleExport()}
        >
          Export CSV
        </Button>
        <Link
          href={`/projects/${projectId}/data/import`}
          className={buttonClasses({ variant: "primary", size: "small" })}
        >
          Import CSV
        </Link>
      </TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Data`}
        title="Data"
        description="Review imported questions and responses. Open a case to see the full text."
        actions={
          <>
            <Button
              variant="secondary"
              pending={exporting}
              disabled={!datasetId}
              title={!datasetId ? "Select a dataset to export." : undefined}
              onClick={() => void handleExport()}
            >
              Export CSV
            </Button>
            <Link
              href={`/projects/${projectId}/data/import`}
              className={buttonClasses({ variant: "primary" })}
            >
              Import CSV
            </Link>
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5 sm:w-56">
              <label
                htmlFor="dataset-filter"
                className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted"
              >
                Dataset
              </label>
              <Select
                id="dataset-filter"
                value={datasetId ? String(datasetId) : ""}
                disabled={datasetsQuery.isLoading}
                onChange={(event) => {
                  const value = event.target.value;
                  void setDatasetId(value ? Number(value) : null);
                  void setPage(1);
                }}
              >
                <option value="">All datasets</option>
                {datasets.map((dataset) => (
                  <option key={dataset.id} value={dataset.id}>
                    {dataset.name} ({dataset.case_count})
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 sm:w-[380px]">
              <label
                htmlFor="case-search"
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
                  id="case-search"
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Search cases"
                  className="h-9 w-full rounded-lg border border-card-border bg-surface pl-9 pr-3 text-[14px] text-ink transition-colors duration-150 ease-ui placeholder:text-muted hover:border-card-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <p className="gk-tabular pb-2 font-mono text-[11px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
              {total} cases
            </p>
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                Density
              </span>
              <DensityToggle density={density} onChange={setDensity} />
            </div>
          </div>
        </div>

        <DataTable
          data={rows}
          columns={columns}
          rowId={(caseItem) => String(caseItem.id)}
          caption="Cases in this project"
          total={total}
          page={safePage}
          limit={safeLimit}
          pages={pages}
          onPageChange={(next) => void setPage(next)}
          onLimitChange={(next) => {
            void setLimit(next);
            void setPage(1);
          }}
          sort={sortState}
          onSortChange={changeSort}
          loading={casesQuery.isLoading && !casesQuery.data}
          error={
            casesQuery.isError
              ? {
                  message: describeError(casesQuery.error),
                  nextStep: errorNextStep(casesQuery.error),
                }
              : null
          }
          onRetry={() => void casesQuery.refetch()}
          empty={
            hasFilters ? (
              <EmptyState
                kicker="No results"
                message="No case matches these filters."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                kicker="No cases yet"
                message="Import a CSV file to add questions and responses."
                action={
                  <Link
                    href={`/projects/${projectId}/data/import`}
                    className={buttonClasses({ variant: "primary" })}
                  >
                    Import CSV
                  </Link>
                }
              />
            )
          }
          density={density}
          itemLabel="CASES"
          mobilePrimaryColumnId="question"
          onRowClick={(caseItem) => void setOpenCaseId(caseItem.id)}
          selectedIds={selectedIds}
          onSelectedIdsChange={(ids) => setSelection({ key: selectionKey, ids })}
        />
      </div>

      <CaseInspector
        open={openCaseId !== null}
        onClose={closeInspector}
        caseId={openCaseId}
        projectId={projectId}
      />
    </div>
  );
}
