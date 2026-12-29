"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import { PageHeader, PageLoading, SectionHeading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible } from "@/components/ui/collapsible";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Textarea, describedBy } from "@/components/ui/form-controls";
import { TrashIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  errorNextStep,
  isNotFound,
  type Evaluator,
  type Project,
} from "@/lib/api/client";
import { padNumber } from "@/lib/format";
import { useProject, useUpdateProject } from "@/features/projects/queries";

import { useEvaluator, useUpdateEvaluator } from "../queries";
import { emptyLevel, evaluatorFormSchema, type EvaluatorFormValues } from "../schemas";

function EvaluatorEditorForm({
  projectId,
  evaluator,
  project,
}: {
  projectId: number;
  evaluator: Evaluator;
  project: Project;
}) {
  const { toast } = useToast();
  const updateEvaluator = useUpdateEvaluator(projectId, evaluator.id);
  const updateProject = useUpdateProject(projectId);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<EvaluatorFormValues>({
    resolver: zodResolver(evaluatorFormSchema),
    defaultValues: {
      name: evaluator.name,
      rubric: {
        levels: evaluator.rubric.levels.map((level) => ({
          label: level.label,
          score: level.score.toFixed(2),
          description: level.description,
        })),
      },
      prompt_template: evaluator.prompt_template ?? "",
      is_default: project.default_evaluator_id === evaluator.id,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rubric.levels",
  });

  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await updateEvaluator.mutateAsync({
        name: values.name,
        rubric: {
          levels: values.rubric.levels.map((level) => ({
            label: level.label.trim(),
            score: Number(level.score),
            description: level.description.trim(),
          })),
        },
        prompt_template: values.prompt_template.trim() ? values.prompt_template : null,
      });
      const isDefault = Boolean(values.is_default);
      if (isDefault && project.default_evaluator_id !== evaluator.id) {
        await updateProject.mutateAsync({ default_evaluator_id: evaluator.id });
      } else if (!isDefault && project.default_evaluator_id === evaluator.id) {
        await updateProject.mutateAsync({ default_evaluator_id: null });
      }
      toast({ title: "Evaluator saved.", tone: "success" });
      reset(values);
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldMap: Array<[string, "name" | "prompt_template"]> = [
          ["name", "name"],
          ["prompt_template", "prompt_template"],
        ];
        let mapped = false;
        for (const [apiField, formField] of fieldMap) {
          const message = error.fieldError(apiField);
          if (message) {
            setError(formField, { message });
            mapped = true;
          }
        }
        if (mapped) {
          return;
        }
      }
      setServerError(describeError(error));
    }
  });

  const pending = updateEvaluator.isPending || updateProject.isPending;
  const levelsError = (() => {
    const rubricErrors = errors.rubric as
      | { message?: string; levels?: { message?: string } }
      | undefined;
    return rubricErrors?.message ?? rubricErrors?.levels?.message;
  })();

  function handleCancel(event: React.MouseEvent<HTMLAnchorElement>) {
    if (isDirty && !window.confirm("You have unsaved changes. Leave the page?")) {
      event.preventDefault();
    }
  }

  const headerActions = (
    <>
      <Button type="submit" form="evaluator-form" variant="primary" pending={pending}>
        Save
      </Button>
      <Link
        href={`/projects/${projectId}/evaluators`}
        onClick={handleCancel}
        className={buttonClasses({ variant: "secondary" })}
      >
        Cancel
      </Link>
    </>
  );

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>{headerActions}</TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Evaluators / ${padNumber(evaluator.id, 2)}`}
        title={evaluator.name}
        description="Editing does not change old runs."
        actions={headerActions}
      />

      <form
        id="evaluator-form"
        onSubmit={onSubmit}
        noValidate
        className="flex max-w-[720px] flex-col gap-6"
      >
        <Field id="evaluator-name" label="Name" error={errors.name?.message}>
          <Input
            id="evaluator-name"
            invalid={Boolean(errors.name)}
            {...describedBy("evaluator-name", undefined, errors.name?.message)}
            {...register("name")}
          />
        </Field>

        <Field
          id="evaluator-kind"
          label="Kind"
          helper="Only instruction alignment is available in v0.1."
        >
          <Input id="evaluator-kind" value="Instruction alignment" readOnly disabled />
        </Field>

        <div className="border border-hairline bg-plate p-4">
          <p className="text-[13px] font-medium leading-[1.3] text-ink">
            System instructions
          </p>
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-soft">
            The judge uses the project prompt or the case prompt. This evaluator does not
            store a system prompt.
          </p>
        </div>

        <section className="flex flex-col gap-4">
          <SectionHeading
            kicker="Rubric"
            title="Levels"
            description="Add 2 to 7 levels. Use a score from 0 to 1 with two decimals. Each label and score must be unique."
          />
          {levelsError ? (
            <p role="alert" className="border border-danger bg-danger-soft px-3 py-2 text-[12px] leading-[1.5] text-danger">
              {levelsError}
            </p>
          ) : null}
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => {
              const labelError = errors.rubric?.levels?.[index]?.label?.message;
              const scoreError = errors.rubric?.levels?.[index]?.score?.message;
              const descriptionError = errors.rubric?.levels?.[index]?.description?.message;
              return (
                <div
                  key={field.id}
                  className="flex flex-col gap-3 border border-hairline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.14em] text-muted">
                      Level {padNumber(index + 1)}
                    </p>
                    <Button
                      variant="danger"
                      size="small"
                      disabled={fields.length <= 2}
                      title={
                        fields.length <= 2
                          ? "Keep at least two levels."
                          : "Delete this level."
                      }
                      onClick={() => remove(index)}
                    >
                      <TrashIcon size={13} />
                      Delete
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                    <Field
                      id={`level-label-${index}`}
                      label="Label"
                      error={labelError}
                    >
                      <Input
                        id={`level-label-${index}`}
                        invalid={Boolean(labelError)}
                        {...describedBy(`level-label-${index}`, undefined, labelError)}
                        {...register(`rubric.levels.${index}.label`)}
                      />
                    </Field>
                    <Field
                      id={`level-score-${index}`}
                      label="Score"
                      error={scoreError}
                    >
                      <Input
                        id={`level-score-${index}`}
                        type="number"
                        step="0.01"
                        min={0}
                        max={1}
                        invalid={Boolean(scoreError)}
                        {...describedBy(`level-score-${index}`, undefined, scoreError)}
                        {...register(`rubric.levels.${index}.score`)}
                      />
                    </Field>
                  </div>
                  <Field
                    id={`level-description-${index}`}
                    label="Description"
                    error={descriptionError}
                  >
                    <Textarea
                      id={`level-description-${index}`}
                      rows={2}
                      invalid={Boolean(descriptionError)}
                      {...describedBy(
                        `level-description-${index}`,
                        undefined,
                        descriptionError,
                      )}
                      {...register(`rubric.levels.${index}.description`)}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="small"
              disabled={fields.length >= 7}
              onClick={() => append(emptyLevel())}
            >
              Add level
            </Button>
            <span className="gk-tabular font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
              {fields.length} / 7 levels
            </span>
          </div>
        </section>

        <Collapsible
          title="Advanced"
          defaultOpen={Boolean(evaluator.prompt_template)}
        >
          <div className="p-4">
            <Field
              id="evaluator-prompt"
              label="Custom judge prompt"
              optional
              helper="Available placeholders: {{system_instructions}}, {{question}}, {{ai_response}} and {{rubric}}."
              error={errors.prompt_template?.message}
            >
              <Textarea
                id="evaluator-prompt"
                rows={10}
                mono
                invalid={Boolean(errors.prompt_template)}
                {...describedBy(
                  "evaluator-prompt",
                  "Available placeholders: {{system_instructions}}, {{question}}, {{ai_response}} and {{rubric}}.",
                  errors.prompt_template?.message,
                )}
                {...register("prompt_template")}
              />
            </Field>
          </div>
        </Collapsible>

        <Checkbox
          id="evaluator-default"
          label="Mark as the default evaluator for this project"
          {...register("is_default")}
        />

        {serverError ? (
          <p role="alert" className="border border-danger bg-danger-soft px-3 py-2 text-[12px] leading-[1.5] text-danger">
            {serverError}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export function EvaluatorEditorPage({
  projectId,
  evaluatorId,
}: {
  projectId: number;
  evaluatorId: number;
}) {
  const evaluatorQuery = useEvaluator(projectId, evaluatorId);
  const projectQuery = useProject(projectId);

  if (evaluatorQuery.isLoading || projectQuery.isLoading) {
    return <PageLoading />;
  }

  if (
    (evaluatorQuery.isError && isNotFound(evaluatorQuery.error)) ||
    (projectQuery.isError && isNotFound(projectQuery.error))
  ) {
    return (
      <div className="flex flex-col gap-8">
        <div className="border-b border-hairline pb-6">
          <p className="font-mono text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-accent">
            Not found
          </p>
          <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink">
            This evaluator does not exist.
          </h1>
          <p className="mt-2 text-[15px] leading-[1.6] text-ink-soft">
            Check the evaluator ID or return to the evaluator list.
          </p>
        </div>
        <div>
          <Link
            href={`/projects/${projectId}/evaluators`}
            className={buttonClasses({ variant: "primary" })}
          >
            Back to evaluators
          </Link>
        </div>
      </div>
    );
  }

  if (evaluatorQuery.isError || projectQuery.isError || !evaluatorQuery.data || !projectQuery.data) {
    const error = evaluatorQuery.error ?? projectQuery.error;
    return (
      <div className="flex flex-col gap-8">
        <PageHeader kicker="Evaluator" title="Evaluator" />
        <ErrorState
          message={describeError(error)}
          nextStep={errorNextStep(error)}
          onRetry={() => {
            void evaluatorQuery.refetch();
            void projectQuery.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <EvaluatorEditorForm
      projectId={projectId}
      evaluator={evaluatorQuery.data}
      project={projectQuery.data}
    />
  );
}

