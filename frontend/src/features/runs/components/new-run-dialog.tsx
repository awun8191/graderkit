"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, describedBy } from "@/components/ui/form-controls";
import { ModelCombobox } from "@/components/ui/model-combobox";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { ApiError, describeError, describeErrorWithNextStep } from "@/lib/api/client";
import type { Project } from "@/lib/api/client";
import { providerLabel } from "@/lib/format";
import { listCases } from "@/features/datasets/api";
import { useEvaluators } from "@/features/evaluators/queries";
import {
  useKeyModels,
  useKeys,
  useRefreshKeyModels,
} from "@/features/providers/queries";
import { useVault } from "@/features/vault/vault-context";

import { useCreateRun, useRuns } from "../queries";
import { runFormSchema, type RunFormValues } from "../schemas";

function NewRunForm({
  project,
  onClose,
  onCreated,
}: {
  project: Project;
  onClose: () => void;
  onCreated?: (runId: number) => void;
}) {
  const vault = useVault();
  const unlocked =
    vault.status?.initialized === true && vault.status.unlocked === true;
  const evaluatorsQuery = useEvaluators(project.id);
  const keysQuery = useKeys();
  const refreshModels = useRefreshKeyModels();
  const runsQuery = useRuns(project.id);
  const createRun = useCreateRun(project.id);
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [lockedError, setLockedError] = useState(false);
  const [modelFeedback, setModelFeedback] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);

  const evaluators = evaluatorsQuery.data ?? [];
  const keys = unlocked ? (keysQuery.data ?? []) : [];

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<RunFormValues>({
    resolver: zodResolver(runFormSchema),
    defaultValues: {
      evaluator_id: project.default_evaluator_id
        ? String(project.default_evaluator_id)
        : "",
      judge_key_id: project.judge_key_id ? String(project.judge_key_id) : "",
      judge_model: project.judge_model ?? "",
      case_mode: "all",
      case_count: "25",
      temperature: "0",
    },
  });

  const judgeKeyRegistration = register("judge_key_id");
  const judgeKeyValue = useWatch({ control, name: "judge_key_id" });
  const judgeModelValue = useWatch({ control, name: "judge_model" });
  const judgeKeyId = judgeKeyValue ? Number(judgeKeyValue) : null;
  const activeKey = keys.find((keyItem) => keyItem.id === judgeKeyId) ?? null;
  const modelsQuery = useKeyModels(judgeKeyId, unlocked);
  const models = modelsQuery.data ?? [];
  const refreshingModels =
    refreshModels.isPending && refreshModels.variables === judgeKeyId;
  const caseMode = useWatch({ control, name: "case_mode" });

  function handleRefreshModels() {
    if (!judgeKeyId) {
      return;
    }
    setModelFeedback(null);
    refreshModels.mutate(judgeKeyId, {
      onSuccess: (items) => {
        setModelFeedback({
          tone: "success",
          message: `Model list refreshed. ${items.length} ${
            items.length === 1 ? "model" : "models"
          } returned.`,
        });
      },
      onError: (error) => {
        setModelFeedback({
          tone: "danger",
          message: `The model list did not refresh. ${describeErrorWithNextStep(error)}`,
        });
      },
    });
  }

  const hasProjectPrompt = Boolean(project.system_prompt && project.system_prompt.trim());
  const missingPrompt = !hasProjectPrompt;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setConflictError(null);
    setLockedError(false);
    try {
      let caseIds: number[] | undefined;
      if (values.case_mode === "first") {
        const count = Math.min(100, Number(values.case_count));
        const page = await listCases(project.id, {
          page: 1,
          limit: count,
          sort: "row_index",
          order: "asc",
        });
        caseIds = page.items.slice(0, count).map((item) => item.id);
        if (caseIds.length === 0) {
          setServerError("The project has no cases. Import cases before you start a run.");
          return;
        }
      }
      const run = await createRun.mutateAsync({
        evaluator_id: Number(values.evaluator_id),
        judge_key_id: Number(values.judge_key_id),
        judge_model: values.judge_model.trim(),
        case_ids: caseIds,
        temperature: Number(values.temperature),
      });
      toast({ title: "Run started.", tone: "success" });
      onClose();
      onCreated?.(run.id);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setConflictError(error.detail);
          void runsQuery.refetch();
          return;
        }
        if (error.status === 423) {
          setLockedError(true);
          return;
        }
        let mapped = false;
        for (const field of [
          "evaluator_id",
          "judge_key_id",
          "judge_model",
          "temperature",
        ] as const) {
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
      setServerError(describeError(error));
    }
  });

  const activeRun = runsQuery.data?.find(
    (run) => run.status === "pending" || run.status === "running",
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {!unlocked ? (
        <Notice
          tone="warning"
          title="The vault is locked."
          action={
            <Button variant="primary" size="small" onClick={vault.openUnlock}>
              Unlock
            </Button>
          }
        >
          Unlock the vault to start a judge run.
        </Notice>
      ) : null}

      <Field
        id="run-evaluator"
        label="Evaluator"
        helper="The rubric and prompt for this run."
        error={errors.evaluator_id?.message}
      >
        {evaluatorsQuery.isLoading ? (
          <div className="h-9 w-full bg-plate" aria-hidden="true" />
        ) : (
          <Select
            id="run-evaluator"
            invalid={Boolean(errors.evaluator_id)}
            {...describedBy("run-evaluator", "The rubric and prompt for this run.", errors.evaluator_id?.message)}
            {...register("evaluator_id")}
          >
            <option value="">Choose an evaluator</option>
            {evaluators.map((evaluator) => (
              <option key={evaluator.id} value={evaluator.id}>
                {evaluator.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field
        id="run-key"
        label="Judge key"
        helper="The stored provider key for the judge."
        error={errors.judge_key_id?.message}
      >
        {unlocked && keysQuery.isLoading ? (
          <div className="h-9 w-full bg-plate" aria-hidden="true" />
        ) : (
          <Select
            id="run-key"
            disabled={!unlocked}
            invalid={Boolean(errors.judge_key_id)}
            {...describedBy("run-key", "The stored provider key for the judge.", errors.judge_key_id?.message)}
            {...judgeKeyRegistration}
            onChange={(event) => {
              judgeKeyRegistration.onChange(event);
              setModelFeedback(null);
              setValue("judge_model", "", {
                shouldDirty: true,
                shouldValidate: false,
              });
            }}
          >
            <option value="">Choose a key</option>
            {keys.map((keyItem) => (
              <option key={keyItem.id} value={keyItem.id}>
                {providerLabel(keyItem.provider)} / {keyItem.label}
              </option>
            ))}
          </Select>
        )}
        {unlocked && !keysQuery.isLoading && keys.length === 0 ? (
          <p className="text-[12px] leading-[1.4] text-muted">
            No stored key is available.{" "}
            <Link href="/settings/providers" className="text-accent underline-offset-4 hover:underline">
              Add a key
            </Link>
          </p>
        ) : null}
      </Field>

      <Field
        id="run-model"
        label="Judge model"
        helper="Choose a model from the selected key."
        error={errors.judge_model?.message}
      >
        <ModelCombobox
          key={judgeKeyId ?? "no-key"}
          id="run-model"
          models={models.map((model) => ({ id: model.id, name: model.name }))}
          value={judgeModelValue ?? ""}
          onChange={(value) =>
            setValue("judge_model", value, { shouldValidate: true, shouldDirty: true })
          }
          groupLabel={activeKey ? `${providerLabel(activeKey.provider)} models` : "Models"}
          loading={unlocked && modelsQuery.isLoading}
          loaded={unlocked && Boolean(activeKey) && modelsQuery.isSuccess}
          error={
            unlocked && modelsQuery.isError
              ? describeErrorWithNextStep(modelsQuery.error)
              : null
          }
          disabled={!unlocked || !activeKey}
          emptyMessage={
            activeKey
              ? "The provider returned no models for this key."
              : "Choose a judge key to load its models."
          }
          invalid={Boolean(errors.judge_model)}
          onRefresh={unlocked && judgeKeyId ? handleRefreshModels : undefined}
          onRetry={unlocked && judgeKeyId ? handleRefreshModels : undefined}
          refreshing={refreshingModels}
          describedBy={errors.judge_model?.message ? "run-model-error" : undefined}
          feedback={modelFeedback}
        />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-[13px] font-medium leading-[1.3] text-ink">Cases</legend>
        <label className="flex items-start gap-2 text-[13px] leading-[1.45] text-ink">
          <input
            type="radio"
            value="all"
            className="mt-0.5 accent-accent"
            {...register("case_mode")}
          />
          <span>
            All cases in the project
            <span className="block text-[12px] leading-[1.4] text-muted">
              Use every case across all datasets.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-[13px] leading-[1.45] text-ink">
          <input
            type="radio"
            value="first"
            className="mt-0.5 accent-accent"
            {...register("case_mode")}
          />
          <span>
            The first N cases
            <span className="block text-[12px] leading-[1.4] text-muted">
              Use the first N cases in row order. The maximum is 100.
            </span>
          </span>
        </label>
        {caseMode === "first" ? (
          <Field id="run-case-count" label="Case count" error={errors.case_count?.message}>
            <Input
              id="run-case-count"
              type="number"
              min={1}
              max={100}
              invalid={Boolean(errors.case_count)}
              {...describedBy("run-case-count", undefined, errors.case_count?.message)}
              {...register("case_count")}
            />
          </Field>
        ) : null}
      </fieldset>

      <Field
        id="run-temperature"
        label="Temperature"
        helper="Use 0 for repeatable scores."
        error={errors.temperature?.message}
      >
        <Input
          id="run-temperature"
          type="number"
          step="0.01"
          min={0}
          max={2}
          invalid={Boolean(errors.temperature)}
          {...describedBy("run-temperature", "Use 0 for repeatable scores.", errors.temperature?.message)}
          {...register("temperature")}
        />
      </Field>

      {missingPrompt ? (
        <Notice
          tone="warning"
          title="No project system prompt is set."
          className="sm:items-start"
        >
          Add a project prompt before you run the judge. A run also needs a case prompt
          for each case that has no project prompt.
        </Notice>
      ) : null}

      {conflictError ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-[14px] border border-danger/25 bg-danger-soft p-3.5 text-[12.5px] leading-[1.5]"
        >
          <p className="font-medium text-danger">{conflictError}</p>
          <p className="text-ink-soft">
            Wait for the active run or cancel it before you start a new run.
          </p>
          {activeRun ? (
            <Link
              href={`/projects/${project.id}/runs/${activeRun.id}`}
              className="w-fit text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
            >
              Open run {activeRun.id}
            </Link>
          ) : (
            <Link
              href={`/projects/${project.id}/runs`}
              className="w-fit text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
            >
              Open runs
            </Link>
          )}
        </div>
      ) : null}

      {lockedError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-tag-border bg-warning-soft p-3.5 text-[12.5px] leading-[1.5] text-ink-soft"
        >
          <span>The vault is locked. Unlock it to start a run.</span>
          <Button variant="secondary" size="small" onClick={vault.openUnlock}>
            Unlock
          </Button>
        </div>
      ) : null}

      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          variant="primary"
          pending={createRun.isPending}
          disabled={!unlocked}
        >
          Start run
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function NewRunDialog({
  project,
  open,
  onClose,
  onCreated,
}: {
  project: Project;
  open: boolean;
  onClose: () => void;
  onCreated?: (runId: number) => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New run"
      description="Start a judge run on the cases of this project."
      className="max-w-[520px]"
    >
      {open ? (
        <NewRunForm project={project} onClose={onClose} onCreated={onCreated} />
      ) : null}
    </Dialog>
  );
}
