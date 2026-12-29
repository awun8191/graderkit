"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, buttonClasses } from "@/components/ui/button";
import { Badge, JudgmentStatusBadge } from "@/components/ui/badge";
import { Collapsible } from "@/components/ui/collapsible";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Select, Textarea, describedBy } from "@/components/ui/form-controls";
import { TrashIcon } from "@/components/ui/icons";
import { Score } from "@/components/ui/score";
import { SideSheet } from "@/components/ui/side-sheet";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import {
  ApiError,
  describeError,
  errorNextStep,
  isNotFound,
  type Judgment,
} from "@/lib/api/client";
import { formatDateTime, formatScore } from "@/lib/format";
import { useEvaluators } from "@/features/evaluators/queries";
import { useProject } from "@/features/projects/queries";
import {
  useCreateRating,
  useDeleteRating,
  useRatings,
} from "@/features/ratings/queries";
import { ratingFormSchema, type RatingFormValues } from "@/features/ratings/schemas";

import { useCase } from "../queries";
import { CaseFormDialog } from "./case-form-dialog";

function FieldBlock({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium leading-[1.3] text-ink">{label}</p>
        {aside}
      </div>
      <div className="text-[14px] leading-[1.55] text-ink-soft">{children}</div>
    </div>
  );
}

function HumanTab({
  caseId,
  labels,
}: {
  caseId: number;
  labels: string[];
}) {
  const ratingsQuery = useRatings(caseId);
  const createRating = useCreateRating(caseId);
  const deleteRating = useDeleteRating(caseId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RatingFormValues>({
    resolver: zodResolver(ratingFormSchema),
    defaultValues: { score: "", label: "", note: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createRating.mutateAsync({
        score: values.score.trim() !== "" ? Number(values.score) : null,
        label: values.label.trim() !== "" ? values.label.trim() : null,
        note: values.note.trim() !== "" ? values.note.trim() : null,
      });
      reset();
    } catch (error) {
      if (error instanceof ApiError) {
        let mapped = false;
        for (const field of ["score", "label", "note"] as const) {
          const message = error.fieldError(field);
          if (message) {
            setError(field, { message });
            mapped = true;
          }
        }
        if (mapped) {
          return;
        }
      }
    }
  });

  const ratings = ratingsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="rating-score" label="Score" helper="Use a value from 0 to 1." error={errors.score?.message}>
            <Input
              id="rating-score"
              type="number"
              step="0.01"
              min={0}
              max={1}
              invalid={Boolean(errors.score)}
              {...describedBy("rating-score", "Use a value from 0 to 1.", errors.score?.message)}
              {...register("score")}
            />
          </Field>
          <Field id="rating-label" label="Label" optional error={errors.label?.message}>
            <Select id="rating-label" {...register("label")}>
              <option value="">No label</option>
              {labels.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="rating-note" label="Note" optional error={errors.note?.message}>
          <Textarea
            id="rating-note"
            rows={3}
            invalid={Boolean(errors.note)}
            {...describedBy("rating-note", undefined, errors.note?.message)}
            {...register("note")}
          />
        </Field>
        <div>
          <Button type="submit" variant="primary" pending={createRating.isPending}>
            Save rating
          </Button>
        </div>
      </form>

      <section className="flex flex-col gap-3">
        <h3 className="text-[13px] font-medium leading-[1.3] text-ink">Rating history</h3>
        {ratingsQuery.isLoading ? (
          <div className="flex flex-col gap-2" aria-hidden="true">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : ratingsQuery.isError ? (
          <ErrorState
            message={describeError(ratingsQuery.error)}
            nextStep={errorNextStep(ratingsQuery.error)}
            onRetry={() => void ratingsQuery.refetch()}
          />
        ) : ratings.length === 0 ? (
          <p className="text-[13px] leading-[1.5] text-muted">
            No human ratings yet. Add the first rating above.
          </p>
        ) : (
          <ul className="border border-hairline">
            {ratings.map((rating) => (
              <li
                key={rating.id}
                className="flex items-start justify-between gap-3 border-b border-hairline px-3 py-2.5 last:border-b-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="gk-tabular font-mono text-[12px] text-ink">
                      {formatScore(rating.score)}
                    </span>
                    {rating.label ? (
                      <span className="text-[13px] text-ink-soft">{rating.label}</span>
                    ) : null}
                    <span className="gk-tabular font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                      {formatDateTime(rating.created_at)}
                    </span>
                  </div>
                  {rating.note ? (
                    <p className="mt-1 break-words text-[12px] leading-[1.5] text-ink-soft">
                      {rating.note}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label="Delete rating"
                  disabled={deleteRating.isPending}
                  onClick={() => deleteRating.mutate(rating.id)}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 ease-ui hover:bg-danger-soft hover:text-danger disabled:pointer-events-none disabled:text-muted max-md:size-11"
                >
                  <TrashIcon size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CaseInspector({
  open,
  onClose,
  caseId,
  projectId,
  judgment,
  judgeModel,
}: {
  open: boolean;
  onClose: () => void;
  caseId: number | null;
  projectId: number;
  judgment?: Judgment | null;
  judgeModel?: string | null;
}) {
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsString.withDefault("case").withOptions({ history: "replace" }),
  );
  const [editOpen, setEditOpen] = useState(false);
  const caseQuery = useCase(open ? caseId : null);
  const projectQuery = useProject(projectId);
  const evaluatorsQuery = useEvaluators(projectId);

  const caseItem = caseQuery.data ?? null;
  const project = projectQuery.data ?? null;
  const evaluators = evaluatorsQuery.data ?? [];
  const defaultEvaluator =
    project?.default_evaluator_id !== null && project?.default_evaluator_id !== undefined
      ? evaluators.find((item) => item.id === project.default_evaluator_id)
      : undefined;
  const labels =
    defaultEvaluator?.rubric.levels.map((level) => level.label) ??
    evaluators[0]?.rubric.levels.map((level) => level.label) ??
    [];

  const title = caseItem ? `Case ${caseItem.row_index}` : "Case";
  const headerExtra = judgment ? (
    <JudgmentStatusBadge status={judgment.status} />
  ) : caseItem ? (
    <Badge tone="muted">Case</Badge>
  ) : null;

  return (
    <SideSheet open={open} onClose={onClose} title={title} headerExtra={headerExtra}>
      {caseQuery.isLoading ? (
        <div className="flex flex-col gap-5 p-5" aria-hidden="true">
          <Skeleton className="h-9 w-48" />
          <SkeletonText lines={4} />
          <SkeletonText lines={5} />
        </div>
      ) : caseQuery.isError ? (
        <div className="p-5">
          {isNotFound(caseQuery.error) ? (
            <EmptyState
              kicker="Not found"
              message="This case does not exist. Close the panel and reload the page."
            />
          ) : (
            <ErrorState
              message={describeError(caseQuery.error)}
              nextStep={errorNextStep(caseQuery.error)}
              onRetry={() => void caseQuery.refetch()}
            />
          )}
        </div>
      ) : caseItem ? (
        <>
          <div className="px-5 pt-3">
            <Tabs
              ariaLabel="Case sections"
              tabs={[
                { id: "case", label: "Case" },
                { id: "judge", label: "Judge" },
                { id: "human", label: "Human" },
              ]}
              value={tab}
              onChange={(next) => void setTab(next)}
            />
          </div>

          {tab === "case" ? (
            <div
              id="panel-case"
              role="tabpanel"
              aria-labelledby="tab-case"
              className="flex flex-col gap-5 p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="gk-tabular font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                  Row {caseItem.row_index}
                  {caseItem.external_id ? ` / ${caseItem.external_id}` : ""}
                </p>
                <Button variant="secondary" size="small" onClick={() => setEditOpen(true)}>
                  Edit case
                </Button>
              </div>
              <FieldBlock label="Question">
                <p className="whitespace-pre-wrap break-words">{caseItem.question}</p>
              </FieldBlock>
              <FieldBlock label="Response">
                <p className="whitespace-pre-wrap break-words">{caseItem.ai_response}</p>
              </FieldBlock>
              <FieldBlock
                label="System prompt"
                aside={
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    {caseItem.system_prompt ? "Case override" : "Project default"}
                  </span>
                }
              >
                {caseItem.system_prompt ? (
                  <pre className="whitespace-pre-wrap break-words bg-plate p-3 font-mono text-[12px] leading-[1.5] text-ink">
                    {caseItem.system_prompt}
                  </pre>
                ) : project?.system_prompt ? (
                  <pre className="whitespace-pre-wrap break-words bg-plate p-3 font-mono text-[12px] leading-[1.5] text-ink">
                    {project.system_prompt}
                  </pre>
                ) : (
                  <p className="text-[13px] text-muted">
                    No system prompt is set for this project.
                  </p>
                )}
              </FieldBlock>
              {caseItem.expected_output ? (
                <FieldBlock label="Expected output">
                  <p className="whitespace-pre-wrap break-words">{caseItem.expected_output}</p>
                </FieldBlock>
              ) : null}
            </div>
          ) : null}

          {tab === "judge" ? (
            <div
              id="panel-judge"
              role="tabpanel"
              aria-labelledby="tab-judge"
              className="flex flex-col gap-5 p-5"
            >
              {judgment ? (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                        Score
                      </span>
                      <Score value={judgment.score} label={judgment.label ?? undefined} showBar />
                    </div>
                    <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                      {judgment.latency_ms ? `${judgment.latency_ms} ms` : ""}
                    </span>
                  </div>
                  {judgeModel ? (
                    <FieldBlock label="Judge model">
                      <p className="gk-tabular break-all font-mono text-[12px] text-ink">
                        {judgeModel}
                      </p>
                    </FieldBlock>
                  ) : null}
                  {judgment.status === "completed" ? (
                    <FieldBlock label="Explanation">
                      <p className="whitespace-pre-wrap break-words">
                        {judgment.explanation ?? "The judge gave no explanation."}
                      </p>
                    </FieldBlock>
                  ) : judgment.status === "failed" ? (
                    <p className="border border-danger bg-danger-soft px-3 py-2 text-[12px] leading-[1.5] text-danger">
                      {judgment.error ?? "The judge call failed. Check the run log and resume the run."}
                    </p>
                  ) : (
                    <p className="text-[13px] leading-[1.5] text-muted">
                      This judgment is still pending. The score appears when the worker finishes it.
                    </p>
                  )}
                  {judgment.status === "completed" ? (
                    <Collapsible title="Raw output">
                      <pre className="gk-sheet-scroll max-h-64 overflow-auto whitespace-pre-wrap break-words bg-plate p-3 font-mono text-[12px] leading-[1.5] text-ink">
                        {judgment.raw_output ??
                          JSON.stringify(
                            {
                              label: judgment.label,
                              score: judgment.score,
                              explanation: judgment.explanation,
                            },
                            null,
                            2,
                          )}
                      </pre>
                    </Collapsible>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/projects/${projectId}/runs/${judgment.run_id}`}
                      className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent underline-offset-4 hover:underline"
                    >
                      Open run {judgment.run_id}
                    </Link>
                    <Link
                      href={`/projects/${projectId}/runs`}
                      className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      Project runs
                    </Link>
                  </div>
                </>
              ) : (
                <EmptyState
                  kicker="No judge result"
                  message="Open this case from a run to see its judge result."
                  action={
                    <Link
                      href={`/projects/${projectId}/runs`}
                      className={buttonClasses({ variant: "secondary", size: "small" })}
                    >
                      Open runs
                    </Link>
                  }
                />
              )}
            </div>
          ) : null}

          {tab === "human" ? (
            <div id="panel-human" role="tabpanel" aria-labelledby="tab-human" className="p-5">
              <HumanTab key={caseItem.id} caseId={caseItem.id} labels={labels} />
            </div>
          ) : null}

          <CaseFormDialog
            caseItem={caseItem}
            projectId={projectId}
            open={editOpen}
            onClose={() => setEditOpen(false)}
          />
        </>
      ) : null}
    </SideSheet>
  );
}
