"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import {
  MissingResource,
  PageHeader,
  PageLoading,
} from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible } from "@/components/ui/collapsible";
import { ErrorState } from "@/components/ui/error-state";
import {
  Field,
  FormError,
  Input,
  Textarea,
  describedBy,
} from "@/components/ui/form-controls";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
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
import {
  emptyLevel,
  evaluatorFormSchema,
  type EvaluatorFormValues,
} from "../schemas";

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
        prompt_template: values.prompt_template.trim()
          ? values.prompt_template
          : null,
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
        Save changes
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
    <div className="flex flex-col gap-5">
      <TopbarAction>{headerActions}</TopbarAction>
      <PageHeader
        kicker={`Project ${padNumber(projectId)} / Evaluators`}
        title={evaluator.name}
        description="Changes apply to future runs. Old runs keep the rubric they were scored with."
        actions={headerActions}
      />

      <form
        id="evaluator-form"
        onSubmit={onSubmit}
        noValidate
        className="flex w-full max-w-[840px] flex-col gap-4"
      >
        <section className="gk-panel flex flex-col gap-4 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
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
              label="Type"
              helper="Only instruction alignment is available in this release."
            >
              <Input
                id="evaluator-kind"
                value="Instruction alignment"
                readOnly
                disabled
              />
            </Field>
          </div>
          <div className="rounded-[14px] bg-plate px-4 py-3.5">
            <p className="text-[13px] font-semibold leading-[1.4] text-ink">
              System instructions come from the project
            </p>
            <p className="mt-1 text-[13px] leading-[1.5] text-muted">
              The judge uses the project prompt, or the case prompt when a case
              overrides it. This evaluator stores only the rubric and its optional
              custom prompt.
            </p>
          </div>
        </section>

        <section className="gk-panel flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
                Rubric levels
              </h2>
              <p className="mt-1 max-w-[60ch] text-[13.5px] leading-[1.5] text-muted">
                Add 2 to 7 levels. Scores go from 0 to 1 with two decimals. Labels
                and scores must each be unique.
              </p>
            </div>
            <span className="gk-tabular shrink-0 rounded-[9px] bg-gold-soft px-2.5 py-1 text-[12px] font-semibold text-gold-ink">
              {fields.length} of 7 levels
            </span>
          </div>

          {levelsError ? <FormError>{levelsError}</FormError> : null}

          <div className="flex flex-col gap-3">
            {fields.map((field, index) => {
              const labelError = errors.rubric?.levels?.[index]?.label?.message;
              const scoreError = errors.rubric?.levels?.[index]?.score?.message;
              const descriptionError =
                errors.rubric?.levels?.[index]?.description?.message;
              return (
                <div
                  key={field.id}
                  className="flex flex-col gap-3 rounded-[16px] border border-hairline bg-plate/50 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="gk-tabular text-[12.5px] font-semibold leading-[1.4] text-muted">
                      Level {padNumber(index + 1)}
                    </p>
                    <button
                      type="button"
                      disabled={fields.length <= 2}
                      title={
                        fields.length <= 2
                          ? "Keep at least two levels."
                          : "Delete this level."
                      }
                      onClick={() => remove(index)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-semibold text-danger transition-colors duration-150 ease-ui hover:bg-danger-soft disabled:pointer-events-none disabled:text-muted max-md:min-h-11"
                    >
                      <TrashIcon size={14} />
                      Delete level
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
                    <Field id={`level-label-${index}`} label="Label" error={labelError}>
                      <Input
                        id={`level-label-${index}`}
                        invalid={Boolean(labelError)}
                        {...describedBy(
                          `level-label-${index}`,
                          undefined,
                          labelError,
                        )}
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
                        inputMode="decimal"
                        invalid={Boolean(scoreError)}
                        {...describedBy(
                          `level-score-${index}`,
                          undefined,
                          scoreError,
                        )}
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

          <div>
            <Button
              variant="secondary"
              disabled={fields.length >= 7}
              onClick={() =>
                append({ ...emptyLevel(), score: "", description: "" })
              }
            >
              <PlusIcon size={15} />
              Add level
            </Button>
          </div>
        </section>

        <section className="gk-panel flex flex-col gap-4 p-5 sm:p-6">
          <Collapsible
            title="Advanced: custom judge prompt"
            defaultOpen={Boolean(evaluator.prompt_template)}
            className="border-0"
          >
            <div className="pt-4">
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

          <div className="border-t border-hairline pt-4">
            <Checkbox
              id="evaluator-default"
              label="Use this evaluator as the default for new runs in this project"
              {...register("is_default")}
            />
          </div>

          {serverError ? <FormError>{serverError}</FormError> : null}
        </section>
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
      <MissingResource
        kicker="Not found"
        title="This evaluator does not exist."
        description="Check the evaluator ID or return to the evaluator list."
        href={`/projects/${projectId}/evaluators`}
        linkLabel="Back to evaluators"
      />
    );
  }

  if (
    evaluatorQuery.isError ||
    projectQuery.isError ||
    !evaluatorQuery.data ||
    !projectQuery.data
  ) {
    const error = evaluatorQuery.error ?? projectQuery.error;
    return (
      <div className="flex flex-col gap-6">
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
