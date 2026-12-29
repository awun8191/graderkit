"use client";

import Link from "next/link";
import { useState, type DragEvent, type ReactNode } from "react";

import { MissingResource, PageHeader } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Field, FormError, Input, Select } from "@/components/ui/form-controls";
import { FileTextIcon, UploadIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  isNotFound,
  type CsvPreview,
  type ImportResult,
} from "@/lib/api/client";
import { cx, formatFileSize, formatNumber } from "@/lib/format";

import {
  useCreateDataset,
  useDatasets,
  useImportCsv,
  usePreviewCsv,
} from "../queries";

function guessColumn(columns: string[], keys: string[]): string {
  const found = columns.find((column) => {
    const lower = column.toLowerCase();
    return keys.some((key) => lower.includes(key));
  });
  return found ?? "";
}

function StepHeading({
  step,
  title,
  description,
}: {
  step: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="gk-tabular grid size-8 shrink-0 place-items-center rounded-[10px] bg-mark-soft text-[12px] font-bold text-mark-ink"
      >
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
          {title}
        </h2>
        <p className="mt-1 max-w-[64ch] text-[13.5px] leading-[1.5] text-muted">
          {description}
        </p>
      </div>
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="gk-panel flex flex-col gap-5 p-5 sm:p-6">{children}</section>;
}

export function ImportPage({ projectId }: { projectId: number }) {
  const { toast } = useToast();
  const datasetsQuery = useDatasets(projectId);
  const previewCsv = usePreviewCsv();
  const createDataset = useCreateDataset(projectId);
  const importCsv = useImportCsv(projectId);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [questionColumn, setQuestionColumn] = useState("");
  const [responseColumn, setResponseColumn] = useState("");
  const [systemPromptColumn, setSystemPromptColumn] = useState("");
  const [expectedOutputColumn, setExpectedOutputColumn] = useState("");
  const [externalIdColumn, setExternalIdColumn] = useState("");

  const [datasetMode, setDatasetMode] = useState<"new" | "existing">("new");
  const [newDatasetName, setNewDatasetName] = useState("");
  const [existingDatasetId, setExistingDatasetId] = useState("");

  const [importError, setImportError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    question?: string;
    response?: string;
  }>({});
  const [result, setResult] = useState<ImportResult | null>(null);

  const datasets = datasetsQuery.data ?? [];
  const pending = createDataset.isPending || importCsv.isPending;

  if (datasetsQuery.isError && isNotFound(datasetsQuery.error)) {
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

  async function loadFile(nextFile: File) {
    setFile(nextFile);
    setPreview(null);
    setPreviewError(null);
    setResult(null);
    setImportError(null);
    setFieldErrors({});
    setQuestionColumn("");
    setResponseColumn("");
    setSystemPromptColumn("");
    setExpectedOutputColumn("");
    setExternalIdColumn("");
    if (!nextFile.name.toLowerCase().endsWith(".csv")) {
      setPreviewError("The file is not a CSV file. Choose a file that ends with .csv.");
      return;
    }
    if (nextFile.size > 10 * 1024 * 1024) {
      setPreviewError("The file is more than 10 MB. Split the file and import each part.");
      return;
    }
    try {
      const nextPreview = await previewCsv.mutateAsync(nextFile);
      setPreview(nextPreview);
      setQuestionColumn(guessColumn(nextPreview.columns, ["question"]));
      setResponseColumn(guessColumn(nextPreview.columns, ["response", "answer"]));
      setSystemPromptColumn(guessColumn(nextPreview.columns, ["system"]));
      setExpectedOutputColumn(guessColumn(nextPreview.columns, ["expected"]));
      setExternalIdColumn(guessColumn(nextPreview.columns, ["external"]));
      if (!newDatasetName.trim()) {
        setNewDatasetName(nextFile.name.replace(/\.csv$/i, "").slice(0, 80));
      }
      if (datasets.length === 0) {
        setDatasetMode("new");
      }
    } catch (error) {
      setPreviewError(describeError(error));
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      void loadFile(dropped);
    }
  }

  const mappingValid = Boolean(preview && questionColumn && responseColumn);
  const datasetValid =
    datasetMode === "new"
      ? newDatasetName.trim().length >= 1 && newDatasetName.trim().length <= 80
      : existingDatasetId !== "" &&
        datasets.some((item) => String(item.id) === existingDatasetId);
  const canImport = Boolean(
    file && preview && mappingValid && datasetValid && !pending,
  );

  async function handleImport() {
    if (!file || !preview || !mappingValid || !datasetValid) {
      return;
    }
    setImportError(null);
    setFieldErrors({});
    try {
      let datasetId: number;
      if (datasetMode === "new") {
        const created = await createDataset.mutateAsync(newDatasetName.trim());
        datasetId = created.id;
      } else {
        datasetId = Number(existingDatasetId);
      }
      const imported = await importCsv.mutateAsync({
        datasetId,
        file,
        questionColumn,
        responseColumn,
        systemPromptColumn: systemPromptColumn || undefined,
        expectedOutputColumn: expectedOutputColumn || undefined,
        externalIdColumn: externalIdColumn || undefined,
        hasHeader: true,
      });
      setResult(imported);
      toast({ title: "Import finished.", tone: "success" });
    } catch (error) {
      if (error instanceof ApiError) {
        const questionError = error.fieldError("question_column");
        const responseError = error.fieldError("response_column");
        if (questionError || responseError) {
          setFieldErrors({
            question: questionError,
            response: responseError,
          });
          return;
        }
      }
      setImportError(describeError(error));
    }
  }

  function startOver() {
    setFile(null);
    setPreview(null);
    setPreviewError(null);
    setResult(null);
    setImportError(null);
    setFieldErrors({});
    setQuestionColumn("");
    setResponseColumn("");
    setSystemPromptColumn("");
    setExpectedOutputColumn("");
    setExternalIdColumn("");
  }

  return (
    <div className="flex flex-col gap-5">
      <TopbarAction>
        <Link
          href={`/projects/${projectId}/data`}
          className={buttonClasses({ variant: "secondary" })}
        >
          Back to data
        </Link>
      </TopbarAction>
      <PageHeader
        kicker={`Project ${String(projectId).padStart(2, "0")} / Data`}
        title="Import CSV"
        description="Add cases from a UTF-8 CSV file. Check the first rows and map the columns before you import."
        actions={
          <Link
            href={`/projects/${projectId}/data`}
            className={buttonClasses({ variant: "secondary" })}
          >
            Back to data
          </Link>
        }
      />

      <Panel>
        <StepHeading
          step="01"
          title="Choose the file"
          description="Upload one CSV file. The file must use UTF-8 encoding, with or without a BOM. The maximum size is 10 MB."
        />
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={cx(
            "flex flex-col items-center gap-3 rounded-[18px] border-2 border-dashed px-5 py-9 text-center transition-colors duration-150 ease-ui",
            dragOver
              ? "border-accent bg-mark-soft/50"
              : "border-card-border bg-plate/70",
          )}
        >
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-[14px] bg-surface text-accent shadow-[var(--shadow-soft)]"
          >
            <UploadIcon size={21} />
          </span>
          <div>
            <p className="text-[15px] font-semibold leading-[1.45] text-ink">
              Drop a CSV file here, or choose one from your computer.
            </p>
            <p className="mt-1 text-[12.5px] leading-[1.5] text-muted">
              Comma separated, UTF-8, up to 10 MB.
            </p>
          </div>
          <label
            htmlFor="csv-file"
            className={buttonClasses({
              variant: "secondary",
              className: "cursor-pointer",
            })}
          >
            Choose file
          </label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) {
                void loadFile(selected);
              }
              event.target.value = "";
            }}
          />
          {file ? (
            <p className="mt-1 inline-flex max-w-full items-center gap-2 rounded-[10px] border border-hairline bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-soft">
              <FileTextIcon size={14} className="shrink-0" />
              <span className="truncate">{file.name}</span>
              <span className="gk-tabular shrink-0 text-muted">
                {formatFileSize(file.size)}
                {previewCsv.isPending ? " · Reading" : ""}
              </span>
            </p>
          ) : null}
        </div>
        {previewError ? (
          <ErrorState
            message={previewError}
            nextStep="Check the file and choose it again. The current file stays selected."
          />
        ) : null}
      </Panel>

      <Panel>
        <StepHeading
          step="02"
          title="Map the columns"
          description="Match each GraderKit field to a column in the CSV file. Question and response are required."
        />
        {preview ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
            <div className="flex min-w-0 flex-col gap-4">
              <dl className="flex flex-wrap gap-x-8 gap-y-3 rounded-[14px] bg-plate px-4 py-3">
                {[
                  { label: "Columns", value: String(preview.columns.length) },
                  { label: "Rows", value: formatNumber(preview.row_count) },
                  {
                    label: "Delimiter",
                    value: preview.delimiter === "," ? "Comma" : preview.delimiter,
                  },
                  { label: "Encoding", value: preview.encoding },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-[12px] font-semibold leading-[1.4] text-muted">
                      {item.label}
                    </dt>
                    <dd className="gk-tabular mt-0.5 text-[13.5px] font-semibold text-ink">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="gk-sheet-scroll overflow-x-auto rounded-[16px] border border-hairline bg-surface">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">
                    The first rows of the CSV file
                  </caption>
                  <thead>
                    <tr>
                      {preview.columns.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className="whitespace-nowrap border-b border-hairline bg-plate px-3.5 py-2.5 text-[12px] font-semibold leading-[1.4] text-muted"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample_rows.map((row, rowIndex) => (
                      <tr
                        key={rowIndex}
                        className="border-b border-hairline last:border-b-0"
                      >
                        {preview.columns.map((column) => (
                          <td
                            key={column}
                            className="max-w-[240px] truncate border-t border-hairline px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-ink-soft first:border-t-0"
                            title={String(row[column] ?? "")}
                          >
                            {String(row[column] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <Field
                id="map-question"
                label="Question"
                helper="Required. The question text."
                error={fieldErrors.question}
              >
                <Select
                  id="map-question"
                  value={questionColumn}
                  invalid={Boolean(fieldErrors.question)}
                  onChange={(event) => setQuestionColumn(event.target.value)}
                >
                  <option value="">Choose a column</option>
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                id="map-response"
                label="Response"
                helper="Required. The AI response text."
                error={fieldErrors.response}
              >
                <Select
                  id="map-response"
                  value={responseColumn}
                  invalid={Boolean(fieldErrors.response)}
                  onChange={(event) => setResponseColumn(event.target.value)}
                >
                  <option value="">Choose a column</option>
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="map-system" label="System prompt" optional>
                <Select
                  id="map-system"
                  value={systemPromptColumn}
                  onChange={(event) => setSystemPromptColumn(event.target.value)}
                >
                  <option value="">No column</option>
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="map-expected" label="Expected output" optional>
                <Select
                  id="map-expected"
                  value={expectedOutputColumn}
                  onChange={(event) => setExpectedOutputColumn(event.target.value)}
                >
                  <option value="">No column</option>
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="map-external" label="External ID" optional>
                <Select
                  id="map-external"
                  value={externalIdColumn}
                  onChange={(event) => setExternalIdColumn(event.target.value)}
                >
                  <option value="">No column</option>
                  {preview.columns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
        ) : (
          <div className="rounded-[16px] border border-dashed border-card-border bg-plate/60">
            <EmptyState
              kicker="No preview yet"
              message="Choose a CSV file in step 1 to load the columns and the first five rows."
            />
          </div>
        )}
      </Panel>

      <Panel>
        <StepHeading
          step="03"
          title="Import"
          description="Choose the dataset that receives the cases."
        />

        {result ? (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[
                { label: "Imported", value: result.imported },
                { label: "Skipped", value: result.skipped },
                ...(result.case_count !== undefined
                  ? [{ label: "Cases in dataset", value: result.case_count }]
                  : []),
              ].map((item) => (
                <div key={item.label} className="rounded-[14px] bg-plate px-4 py-3.5">
                  <p className="gk-tabular text-[26px] font-bold leading-none tracking-[-0.03em] text-ink">
                    {formatNumber(item.value)}
                  </p>
                  <p className="mt-1.5 text-[12.5px] font-medium text-muted">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
            {result.errors && result.errors.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-[13.5px] font-semibold leading-[1.3] text-ink">
                  Skipped rows
                </p>
                <ul className="gk-sheet-scroll max-h-64 overflow-auto rounded-[14px] border border-hairline">
                  {result.errors.map((item) => (
                    <li
                      key={`${item.row}-${item.message}`}
                      className="flex flex-wrap items-baseline gap-3 border-b border-hairline px-3.5 py-2.5 text-[12.5px] leading-[1.45] last:border-b-0"
                    >
                      <span className="gk-tabular text-[12px] font-semibold text-muted">
                        Row {item.row}
                      </span>
                      <span className="text-ink-soft">{item.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[13.5px] leading-[1.5] text-muted">
                No rows were skipped.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/projects/${projectId}/data?dataset=${result.dataset_id}`}
                className={buttonClasses({ variant: "primary" })}
              >
                View cases
              </Link>
              <Button variant="secondary" onClick={startOver}>
                Import another file
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
              <fieldset className="flex flex-col gap-3">
                <legend className="text-[13px] font-semibold leading-[1.35] text-ink">
                  Dataset
                </legend>
                <label className="flex items-start gap-2.5 rounded-[12px] border border-hairline bg-plate/60 px-3.5 py-3 text-[13.5px] leading-[1.45] text-ink">
                  <input
                    type="radio"
                    name="dataset-mode"
                    checked={datasetMode === "new"}
                    onChange={() => setDatasetMode("new")}
                    className="mt-0.5 size-4 accent-accent"
                  />
                  <span>Create a new dataset</span>
                </label>
                <label className="flex items-start gap-2.5 rounded-[12px] border border-hairline bg-plate/60 px-3.5 py-3 text-[13.5px] leading-[1.45] text-ink">
                  <input
                    type="radio"
                    name="dataset-mode"
                    checked={datasetMode === "existing"}
                    onChange={() => setDatasetMode("existing")}
                    disabled={datasets.length === 0}
                    className="mt-0.5 size-4 accent-accent"
                  />
                  <span>
                    Add to an existing dataset
                    {datasets.length === 0 ? (
                      <span className="block text-[12px] leading-[1.4] text-muted">
                        No dataset exists yet. Create a new dataset.
                      </span>
                    ) : null}
                  </span>
                </label>
              </fieldset>

              {datasetMode === "new" ? (
                <Field
                  id="new-dataset-name"
                  label="Dataset name"
                  helper="Use a name that describes the source file."
                >
                  <Input
                    id="new-dataset-name"
                    value={newDatasetName}
                    maxLength={80}
                    onChange={(event) => setNewDatasetName(event.target.value)}
                  />
                </Field>
              ) : (
                <Field id="existing-dataset" label="Existing dataset">
                  <Select
                    id="existing-dataset"
                    value={existingDatasetId}
                    onChange={(event) => setExistingDatasetId(event.target.value)}
                  >
                    <option value="">Choose a dataset</option>
                    {datasets.map((dataset) => (
                      <option key={dataset.id} value={dataset.id}>
                        {dataset.name} ({dataset.case_count} cases)
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>

            {importError ? (
              <FormError>
                {importError} Check the file and the column mapping, then try again.
              </FormError>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                disabled={!canImport}
                pending={pending}
                onClick={() => void handleImport()}
              >
                {preview
                  ? `Import ${formatNumber(preview.row_count)} rows`
                  : "Import rows"}
              </Button>
              {!mappingValid || !preview ? (
                <p className="text-[12.5px] leading-[1.5] text-muted">
                  Choose a file and map the question and response columns first.
                </p>
              ) : null}
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
