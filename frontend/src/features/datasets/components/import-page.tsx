"use client";

import Link from "next/link";
import { useState, type DragEvent } from "react";

import { PageHeader, SectionHeading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { UploadIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  type CsvPreview,
  type ImportResult,
} from "@/lib/api/client";
import { cx, formatFileSize, formatNumber, padNumber } from "@/lib/format";

import { useCreateDataset, useDatasets, useImportCsv, usePreviewCsv } from "../queries";

function guessColumn(columns: string[], keys: string[]): string {
  const found = columns.find((column) => {
    const lower = column.toLowerCase();
    return keys.some((key) => lower.includes(key));
  });
  return found ?? "";
}

export function ImportPage({ projectId }: { projectId: number }) {
  const { toast } = useToast();
  const datasetsQuery = useDatasets(projectId);
  const previewCsv = usePreviewCsv();
  const createDataset = useCreateDataset(projectId);
  const importCsv = useImportCsv();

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
  const [fieldErrors, setFieldErrors] = useState<{ question?: string; response?: string }>({});
  const [result, setResult] = useState<ImportResult | null>(null);

  const datasets = datasetsQuery.data ?? [];
  const pending = createDataset.isPending || importCsv.isPending;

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
      : existingDatasetId !== "" && datasets.some((item) => String(item.id) === existingDatasetId);
  const canImport = Boolean(file && preview && mappingValid && datasetValid && !pending);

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
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Link
          href={`/projects/${projectId}/data`}
          className={buttonClasses({ variant: "secondary", size: "small" })}
        >
          Back to data
        </Link>
      </TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Data / Import`}
        title="Import CSV"
        description="Add cases from a UTF-8 CSV file. Map the columns before you import."
        actions={
          <Link
            href={`/projects/${projectId}/data`}
            className={buttonClasses({ variant: "secondary" })}
          >
            Back to data
          </Link>
        }
      />

      <section className="flex flex-col gap-4 border-b border-hairline pb-8">
        <SectionHeading
          kicker="Step 01"
          title="Choose the file"
          description="Upload one CSV file. The file must use UTF-8 encoding or UTF-8 with a BOM."
        />
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={cx(
            "flex flex-col items-center gap-3 border border-dashed bg-plate px-6 py-10 text-center",
            dragOver ? "border-accent" : "border-card-border",
          )}
        >
          <UploadIcon size={20} className="text-muted" />
          <p className="text-[15px] leading-[1.6] text-ink">
            Drop a CSV file here or choose a file.
          </p>
          <p className="text-[12px] leading-[1.5] text-muted">
            Maximum size is 10 MB. Use UTF-8 encoding.
          </p>
          <label
            htmlFor="csv-file"
            className={buttonClasses({ variant: "secondary", size: "default", className: "cursor-pointer" })}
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
            <p className="gk-tabular mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-soft">
              {file.name} / {formatFileSize(file.size)}
              {previewCsv.isPending ? " / reading" : ""}
            </p>
          ) : null}
        </div>
        {previewError ? (
          <ErrorState
            message={previewError}
            nextStep="Check the file and choose it again. The current file stays selected."
          />
        ) : null}
      </section>

      <section className="flex flex-col gap-4 border-b border-hairline pb-8">
        <SectionHeading
          kicker="Step 02"
          title="Map the columns"
          description="Match each GraderKit field to a column in the CSV file."
        />
        {preview ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex min-w-0 flex-col gap-4">
              <dl className="flex flex-wrap gap-x-8 gap-y-2 border border-hairline px-4 py-3">
                <div>
                  <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                    Columns
                  </dt>
                  <dd className="gk-tabular font-mono text-[12px] text-ink">
                    {preview.columns.length}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                    Rows
                  </dt>
                  <dd className="gk-tabular font-mono text-[12px] text-ink">
                    {formatNumber(preview.row_count)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                    Delimiter
                  </dt>
                  <dd className="gk-tabular font-mono text-[12px] text-ink">
                    {preview.delimiter === "," ? "Comma" : preview.delimiter}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                    Encoding
                  </dt>
                  <dd className="font-mono text-[12px] text-ink">{preview.encoding}</dd>
                </div>
              </dl>
              <div className="overflow-x-auto border border-hairline">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">The first five rows of the CSV file</caption>
                  <thead>
                    <tr>
                      {preview.columns.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className="border-b border-hairline px-3 py-2 font-mono text-[10px] font-normal uppercase leading-[1.4] tracking-[0.12em] text-muted"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample_rows.map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-b border-hairline last:border-b-0">
                        {preview.columns.map((column) => (
                          <td
                            key={column}
                            className="max-w-[240px] truncate px-3 py-2 text-[12px] leading-[1.45] text-ink-soft"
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
          <EmptyState
            kicker="No preview yet"
            message="Choose a CSV file in step 1 to load the columns and the first five rows."
          />
        )}
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeading
          kicker="Step 03"
          title="Import"
          description="Choose the dataset that receives the cases."
        />

        {result ? (
          <div className="flex flex-col gap-5 border border-hairline p-5">
            <div className="flex flex-wrap gap-8">
              <div>
                <p className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                  Imported
                </p>
                <p className="gk-tabular mt-1 font-mono text-[24px] font-medium leading-none text-ink">
                  {formatNumber(result.imported)}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                  Skipped
                </p>
                <p className="gk-tabular mt-1 font-mono text-[24px] font-medium leading-none text-ink">
                  {formatNumber(result.skipped)}
                </p>
              </div>
              {result.case_count !== undefined ? (
                <div>
                  <p className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em] text-muted">
                    Cases in dataset
                  </p>
                  <p className="gk-tabular mt-1 font-mono text-[24px] font-medium leading-none text-ink">
                    {formatNumber(result.case_count)}
                  </p>
                </div>
              ) : null}
            </div>
            {result.errors && result.errors.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium leading-[1.3] text-ink">Skipped rows</p>
                <ul className="border border-hairline">
                  {result.errors.map((item) => (
                    <li
                      key={`${item.row}-${item.message}`}
                      className="flex flex-wrap items-baseline gap-3 border-b border-hairline px-3 py-2 text-[12px] leading-[1.45] last:border-b-0"
                    >
                      <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Row {item.row}
                      </span>
                      <span className="text-ink-soft">{item.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[13px] leading-[1.5] text-muted">No rows were skipped.</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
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
            <div className="flex flex-col gap-4">
              <fieldset className="flex flex-col gap-2">
                <legend className="text-[13px] font-medium leading-[1.3] text-ink">
                  Dataset
                </legend>
                <label className="flex items-start gap-2 text-[13px] leading-[1.45] text-ink">
                  <input
                    type="radio"
                    name="dataset-mode"
                    checked={datasetMode === "new"}
                    onChange={() => setDatasetMode("new")}
                    className="mt-0.5 accent-accent"
                  />
                  <span>Create a new dataset</span>
                </label>
                <label className="flex items-start gap-2 text-[13px] leading-[1.45] text-ink">
                  <input
                    type="radio"
                    name="dataset-mode"
                    checked={datasetMode === "existing"}
                    onChange={() => setDatasetMode("existing")}
                    disabled={datasets.length === 0}
                    className="mt-0.5 accent-accent"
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
                <div className="max-w-[420px]">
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
                </div>
              ) : (
                <div className="max-w-[420px]">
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
                </div>
              )}
            </div>

            {importError ? (
              <ErrorState
                message={importError}
                nextStep="Check the file and the column mapping, then try again."
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                disabled={!canImport}
                pending={pending}
                onClick={() => void handleImport()}
              >
                {preview ? `Import ${preview.row_count} rows` : "Import rows"}
              </Button>
              {!mappingValid || !preview ? (
                <p className="text-[12px] leading-[1.5] text-muted">
                  Choose a file and map the question and response columns first.
                </p>
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
