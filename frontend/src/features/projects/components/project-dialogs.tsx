"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, describedBy } from "@/components/ui/form-controls";
import { ModelCombobox } from "@/components/ui/model-combobox";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  describeErrorWithNextStep,
  type Project,
} from "@/lib/api/client";
import { providerLabel } from "@/lib/format";
import { useEvaluators } from "@/features/evaluators/queries";
import {
  useKeyModels,
  useKeys,
  useRefreshKeyModels,
} from "@/features/providers/queries";
import { useVault } from "@/features/vault/vault-context";

import { useCreateProject, useUpdateProject } from "../queries";
import {
  projectCreateSchema,
  projectEditSchema,
  type ProjectCreateValues,
  type ProjectEditValues,
} from "../schemas";

function CreateProjectForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (project: Project) => void;
}) {
  const createProject = useCreateProject();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProjectCreateValues>({
    resolver: zodResolver(projectCreateSchema),
    defaultValues: { name: "", description: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const created = await createProject.mutateAsync({
        name: values.name,
        description: values.description.trim() ? values.description.trim() : undefined,
      });
      toast({ title: "Project created.", tone: "success" });
      reset();
      onClose();
      onCreated?.(created);
    } catch (error) {
      if (error instanceof ApiError) {
        const nameError = error.fieldError("name");
        const descriptionError = error.fieldError("description");
        if (nameError) {
          setError("name", { message: nameError });
        }
        if (descriptionError) {
          setError("description", { message: descriptionError });
        }
        if (nameError || descriptionError) {
          return;
        }
      }
      setServerError(describeError(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="project-name" label="Name" error={errors.name?.message}>
        <Input
          id="project-name"
          autoFocus
          invalid={Boolean(errors.name)}
          {...describedBy("project-name", undefined, errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field
        id="project-description"
        label="Description"
        optional
        helper="One sentence about what this project evaluates."
        error={errors.description?.message}
      >
        <Textarea
          id="project-description"
          rows={3}
          invalid={Boolean(errors.description)}
          {...describedBy(
            "project-description",
            "One sentence about what this project evaluates.",
            errors.description?.message,
          )}
          {...register("description")}
        />
      </Field>
      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" pending={createProject.isPending}>
          Create project
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function CreateProjectDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (project: Project) => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New project"
      description="A project groups datasets, evaluators and judge runs."
    >
      {open ? <CreateProjectForm onClose={onClose} onCreated={onCreated} /> : null}
    </Dialog>
  );
}

function EditProjectForm({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const updateProject = useUpdateProject(project.id);
  const vault = useVault();
  const unlocked =
    vault.status?.initialized === true && vault.status.unlocked === true;
  const keysQuery = useKeys();
  const refreshModels = useRefreshKeyModels();
  const keys = unlocked ? (keysQuery.data ?? []) : [];
  const evaluatorsQuery = useEvaluators(project.id);
  const evaluators = evaluatorsQuery.data ?? [];
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [modelFeedback, setModelFeedback] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ProjectEditValues>({
    resolver: zodResolver(projectEditSchema),
    defaultValues: {
      name: project.name,
      description: project.description ?? "",
      system_prompt: project.system_prompt ?? "",
      judge_key_id: project.judge_key_id ? String(project.judge_key_id) : "",
      judge_model: project.judge_model ?? "",
      default_evaluator_id: project.default_evaluator_id
        ? String(project.default_evaluator_id)
        : "",
    },
  });

  const judgeKeyRegistration = register("judge_key_id");
  const judgeKeyIdValue = useWatch({ control, name: "judge_key_id" });
  const judgeModelValue = useWatch({ control, name: "judge_model" });
  const judgeKeyId = judgeKeyIdValue ? Number(judgeKeyIdValue) : null;
  const activeKey = keys.find((keyItem) => keyItem.id === judgeKeyId) ?? null;
  const modelsQuery = useKeyModels(judgeKeyId, unlocked);
  const models = modelsQuery.data ?? [];
  const refreshingModels =
    refreshModels.isPending && refreshModels.variables === judgeKeyId;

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

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await updateProject.mutateAsync({
        name: values.name,
        description: values.description.trim() ? values.description.trim() : null,
        system_prompt: values.system_prompt.trim() ? values.system_prompt : null,
        judge_key_id: values.judge_key_id ? Number(values.judge_key_id) : null,
        judge_model: values.judge_model.trim() ? values.judge_model.trim() : null,
        default_evaluator_id: values.default_evaluator_id
          ? Number(values.default_evaluator_id)
          : null,
      });
      toast({ title: "Project saved.", tone: "success" });
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        const fields: Array<keyof ProjectEditValues> = [
          "name",
          "description",
          "system_prompt",
          "judge_key_id",
          "judge_model",
          "default_evaluator_id",
        ];
        let mapped = false;
        for (const field of fields) {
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

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="edit-project-name" label="Name" error={errors.name?.message}>
        <Input
          id="edit-project-name"
          invalid={Boolean(errors.name)}
          {...describedBy("edit-project-name", undefined, errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field
        id="edit-project-description"
        label="Description"
        optional
        error={errors.description?.message}
      >
        <Textarea
          id="edit-project-description"
          rows={2}
          invalid={Boolean(errors.description)}
          {...describedBy("edit-project-description", undefined, errors.description?.message)}
          {...register("description")}
        />
      </Field>
      <Field
        id="edit-project-prompt"
        label="System instructions"
        optional
        helper="The judge uses these instructions when a case has no system prompt."
        error={errors.system_prompt?.message}
      >
        <Textarea
          id="edit-project-prompt"
          rows={5}
          mono
          invalid={Boolean(errors.system_prompt)}
          {...describedBy(
            "edit-project-prompt",
            "The judge uses these instructions when a case has no system prompt.",
            errors.system_prompt?.message,
          )}
          {...register("system_prompt")}
        />
      </Field>
      {!unlocked ? (
        <p className="rounded-[12px] border border-tag-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] leading-[1.5] text-ink-soft">
          The vault is locked. Unlock it to change the judge key and model.
        </p>
      ) : null}
      <Field
        id="edit-project-key"
        label="Judge key"
        optional
        helper="The stored key for the default judge."
        error={errors.judge_key_id?.message}
      >
        {unlocked && keysQuery.isLoading ? (
          <div className="h-9 w-full bg-plate" aria-hidden="true" />
        ) : (
          <Select
            id="edit-project-key"
            disabled={!unlocked}
            invalid={Boolean(errors.judge_key_id)}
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
            <option value="">No default key</option>
            {keys.map((keyItem) => (
              <option key={keyItem.id} value={keyItem.id}>
                {providerLabel(keyItem.provider)} / {keyItem.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field
        id="edit-project-model"
        label="Judge model"
        optional
        helper="Choose a model from the selected key."
        error={errors.judge_model?.message}
      >
        <ModelCombobox
          key={judgeKeyId ?? "no-key"}
          id="edit-project-model"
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
              : "Choose a stored key to load its models."
          }
          invalid={Boolean(errors.judge_model)}
          onRefresh={unlocked && judgeKeyId ? handleRefreshModels : undefined}
          onRetry={unlocked && judgeKeyId ? handleRefreshModels : undefined}
          refreshing={refreshingModels}
          describedBy={
            errors.judge_model?.message ? "edit-project-model-error" : undefined
          }
          feedback={modelFeedback}
        />
      </Field>
      <Field
        id="edit-project-evaluator"
        label="Default evaluator"
        optional
        helper="New runs use this evaluator by default."
        error={errors.default_evaluator_id?.message}
      >
        {evaluatorsQuery.isLoading ? (
          <div className="h-9 w-full bg-plate" aria-hidden="true" />
        ) : (
          <Select
            id="edit-project-evaluator"
            {...register("default_evaluator_id")}
          >
            <option value="">No default evaluator</option>
            {evaluators.map((evaluator) => (
              <option key={evaluator.id} value={evaluator.id}>
                {evaluator.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" pending={updateProject.isPending}>
          Save changes
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function EditProjectDialog({
  project,
  open,
  onClose,
}: {
  project: Project;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit project"
      description="Change the project details and the default judge settings."
      className="max-w-[560px]"
    >
      {open ? <EditProjectForm project={project} onClose={onClose} /> : null}
    </Dialog>
  );
}
