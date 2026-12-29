"use client";

import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { useEffect, useMemo, useState } from "react";

import {
  MissingResource,
  PageHeader,
  PageLoading,
} from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { DensityToggle } from "@/components/ui/density-toggle";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/form-controls";
import { DownloadIcon, MoreHorizontalIcon, UploadIcon } from "@/components/ui/icons";
import { SearchInput } from "@/components/ui/search-input";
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
import { formatNumber, formatScore } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";

import { useRatings } from "@/features/ratings/queries";

import { exportDataset } from "../api";
import { useCases, useDatasets, useDeleteCase } from "../queries";
import { CaseInspector } from "./case-inspector";

const VALID_SORTS = ["row_index", "question", "created_at", "updated_at"] as const;
type SortKey = (typeof VALID_SORTS)[number];

const urlOptions = { history: "replace" as const };

type RatingsState = "checking" | "ready" | "unavailable";

function UnavailableRating() {
  return (
    <span
      className="text-[12.5px] text-muted"
      title="Ratings could not be loaded from the API."
    >
      Unavailable
    </span>
  );
}

function HumanRatingCell({
  caseId,
  ratingsState,
}: {
  caseId: number;
  ratingsState: RatingsState;
}) {
  const ratingsQuery = useRatings(caseId, { enabled: ratingsState === "ready" });
  if (ratingsState === "checking" || ratingsQuery.isLoading) {
    return <Skeleton className="ml-auto h-3.5 w-9" />;
  }
  if (ratingsState === "unavailable" || ratingsQuery.isError) {
    return <UnavailableRating />;
  }
  const latest = ratingsQuery.data?.[0];
  if (!latest || latest.score === null || latest.score === undefined) {
    return <span className="text-[12.5px] text-muted">Not rated</span>;
  }
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="gk-tabular text-[13px] font-bold leading-[1.3] text-ink">
        {formatScore(latest.score)}
      </span>
      {latest.label ? (
        <span className="text-[11.5px] leading-[1.3] text-muted">{latest.label}</span>
      ) : null}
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

  // Probe the ratings endpoint once per page before asking for ratings on
  // every row. If the endpoint is missing or failing, all cells show an
  // honest unavailable state instead of fanning out one request per case.
  const ratingsProbe = useRatings(rows[0]?.id ?? null);
  const ratingsState: RatingsState =
    rows.length === 0 || ratingsProbe.isSuccess
      ? "ready"
      : ratingsProbe.isError
        ? "unavailable"
        : "checking";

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
      downloadTextFile(
        text,
        dataset?.source_filename ?? `dataset-${datasetId}-cases.csv`,
      );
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
        <span className="gk-tabular text-[12px] font-medium text-muted">
          {caseItem.row_index}
        </span>
      ),
      className: "w-16",
    },
    {
      id: "question",
      header: "Case",
      sortKey: "question",
      cell: (caseItem) => (
        <p className="line-clamp-2 max-w-[440px] text-[13.5px] font-semibold leading-[1.4] text-ink">
          {caseItem.question}
        </p>
      ),
    },
    {
      id: "response",
      header: "Response",
      mobile: false,
      cell: (caseItem) => (
        <p className="line-clamp-2 max-w-[420px] text-[13px] leading-[1.45] text-muted">
          {caseItem.ai_response}
        </p>
      ),
    },
    {
      id: "dataset",
      header: "Dataset",
      cell: (caseItem) => (
        <span className="inline-flex max-w-[170px] items-center truncate rounded-[8px] bg-plate px-2 py-1 text-[11.5px] font-medium leading-[1.35] text-ink-soft">
          {datasetName(caseItem.dataset_id)}
        </span>
      ),
    },
    {
      id: "human",
      header: "Human rating",
      align: "right",
      cell: (caseItem) => (
        <HumanRatingCell caseId={caseItem.id} ratingsState={ratingsState} />
      ),
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: true,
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
      <MissingResource
        kicker="Not found"
        title="This project does not exist."
        description="Check the project ID or return to the project list."
        href="/projects"
        linkLabel="Back to projects"
      />
    );
  }

  if (casesQuery.isLoading && !casesQuery.data) {
    return <PageLoading />;
  }

  const hasFilters = Boolean(datasetId || qValue);

  const actions = (
    <>
      <Button
        variant="secondary"
        pending={exporting}
        disabled={!datasetId}
        title={!datasetId ? "Select a dataset to export." : undefined}
        onClick={() => void handleExport()}
      >
        <DownloadIcon size={15} />
        Export CSV
      </Button>
      <Link
        href={`/projects/${projectId}/data/import`}
        className={buttonClasses({ variant: "primary" })}
      >
        <UploadIcon size={15} />
        Import CSV
      </Link>
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <TopbarAction>{actions}</TopbarAction>
      <PageHeader
        kicker={`Project ${String(projectId).padStart(2, "0")}`}
        title="Data"
        description="Review imported questions and responses. Open a case to read the full text and human ratings."
        actions={actions}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div>
            <label htmlFor="dataset-filter" className="sr-only">
              Dataset
            </label>
            <Select
              id="dataset-filter"
              wrapperClassName="w-full sm:w-56"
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
          <SearchInput
            id="case-search"
            value={searchText}
            onChange={setSearchText}
            placeholder="Search questions and responses"
            className="w-full sm:w-[320px]"
          />
          <p className="gk-tabular whitespace-nowrap px-1 text-[13px] text-muted">
            {formatNumber(total)} {total === 1 ? "case" : "cases"}
            {hasFilters ? " match" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DensityToggle density={density} onChange={setDensity} />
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
        itemLabel="cases"
        mobilePrimaryColumnId="question"
        onRowClick={(caseItem) => void setOpenCaseId(caseItem.id)}
        selectedIds={selectedIds}
        onSelectedIdsChange={(ids) => setSelection({ key: selectionKey, ids })}
      />

      <CaseInspector
        open={openCaseId !== null}
        onClose={closeInspector}
        caseId={openCaseId}
        projectId={projectId}
      />
    </div>
  );
}
