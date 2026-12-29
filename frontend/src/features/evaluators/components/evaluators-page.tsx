"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { MissingResource, PageHeader } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Field,
  FormError,
  Input,
  describedBy,
} from "@/components/ui/form-controls";
import { MoreHorizontalIcon, PlusIcon } from "@/components/ui/icons";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  errorNextStep,
  isNotFound,
  type Evaluator,
} from "@/lib/api/client";
import { formatDateTime, padNumber } from "@/lib/format";
import { useProject, useUpdateProject } from "@/features/projects/queries";

import { useCreateEvaluator, useDeleteEvaluator, useEvaluators } from "../queries";

const newEvaluatorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter an evaluator name.")
    .max(80, "Use at most 80 characters."),
});

type NewEvaluatorValues = z.infer<typeof newEvaluatorSchema>;

function NewEvaluatorForm({
  projectId,
  onClose,
}: {
  projectId: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const createEvaluator = useCreateEvaluator(projectId);
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewEvaluatorValues>({
    resolver: zodResolver(newEvaluatorSchema),
    defaultValues: { name: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const created = await createEvaluator.mutateAsync({
        name: values.name,
        kind: "instruction_alignment",
        rubric: {
          levels: [
            {
              label: "Meets",
              score: 1,
              description: "The answer meets the instruction.",
            },
            {
              label: "Does not meet",
              score: 0,
              description: "The answer does not meet the instruction.",
            },
          ],
        },
      });
      toast({ title: "Evaluator created.", tone: "success" });
      onClose();
      router.push(`/projects/${projectId}/evaluators/${created.id}`);
    } catch (error) {
      if (error instanceof ApiError) {
        const nameError = error.fieldError("name");
        if (nameError) {
          setError("name", { message: nameError });
          return;
        }
      }
      setServerError(describeError(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="evaluator-name" label="Name" error={errors.name?.message}>
        <Input
          id="evaluator-name"
          autoFocus
          placeholder="For example: Support answer quality"
          invalid={Boolean(errors.name)}
          {...describedBy("evaluator-name", undefined, errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field
        id="evaluator-kind"
        label="Type"
        helper="GraderKit adds two starter levels. Edit them after you create the evaluator."
      >
        <Input id="evaluator-kind" value="Instruction alignment" readOnly disabled />
      </Field>
      {serverError ? <FormError>{serverError}</FormError> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        <Button type="submit" variant="primary" pending={createEvaluator.isPending}>
          Create evaluator
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function EvaluatorsPage({ projectId }: { projectId: number }) {
  const router = useRouter();
  const { toast } = useToast();
  const projectQuery = useProject(projectId);
  const evaluatorsQuery = useEvaluators(projectId);
  const updateProject = useUpdateProject(projectId);
  const deleteEvaluator = useDeleteEvaluator(projectId);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Evaluator | null>(null);

  const project = projectQuery.data;
  const evaluators = evaluatorsQuery.data ?? [];

  async function setDefault(evaluator: Evaluator) {
    try {
      await updateProject.mutateAsync({ default_evaluator_id: evaluator.id });
      toast({ title: "Default evaluator updated." });
    } catch (error) {
      toast({
        title: "The default evaluator was not updated.",
        description: describeError(error),
        tone: "danger",
      });
    }
  }

  function confirmDelete() {
    if (!deleteTarget) {
      return;
    }
    const target = deleteTarget;
    deleteEvaluator.mutate(target.id, {
      onSuccess: () => {
        toast({ title: "Evaluator deleted." });
        setDeleteTarget(null);
        if (project?.default_evaluator_id === target.id) {
          void projectQuery.refetch();
        }
      },
      onError: (error) => {
        toast({
          title: "The evaluator was not deleted.",
          description: describeError(error),
          tone: "danger",
        });
        setDeleteTarget(null);
      },
    });
  }

  const columns: DataTableColumn<Evaluator>[] = [
    {
      id: "name",
      header: "Evaluator",
      cell: (evaluator) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link
            href={`/projects/${projectId}/evaluators/${evaluator.id}`}
            onClick={(event) => event.stopPropagation()}
            className="text-[14px] font-semibold leading-[1.4] text-ink underline-offset-4 hover:text-accent hover:underline"
          >
            {evaluator.name}
          </Link>
          <span className="text-[12px] leading-[1.35] text-muted">
            Updated {formatDateTime(evaluator.updated_at)}
          </span>
        </div>
      ),
    },
    {
      id: "kind",
      header: "Type",
      cell: () => (
        <span className="text-[13px] leading-[1.45] text-ink-soft">
          Instruction alignment
        </span>
      ),
    },
    {
      id: "levels",
      header: "Levels",
      align: "right",
      cell: (evaluator) => (
        <span className="gk-tabular text-[13px] font-semibold text-ink">
          {evaluator.rubric.levels.length}
        </span>
      ),
    },
    {
      id: "default",
      header: "Default",
      cell: (evaluator) =>
        project?.default_evaluator_id === evaluator.id ? (
          <Badge tone="accent">Default</Badge>
        ) : (
          <span className="text-[12.5px] text-muted">-</span>
        ),
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: true,
      cell: (evaluator) => (
        <div className="flex justify-end">
          <DropdownMenu
            label={`Actions for ${evaluator.name}`}
            trigger={<MoreHorizontalIcon size={16} />}
            items={[
              {
                id: "open",
                label: "Open",
                onSelect: () =>
                  router.push(`/projects/${projectId}/evaluators/${evaluator.id}`),
              },
              {
                id: "default",
                label: "Set as default",
                disabled: project?.default_evaluator_id === evaluator.id,
                onSelect: () => void setDefault(evaluator),
              },
              {
                id: "delete",
                label: "Delete",
                danger: true,
                onSelect: () => setDeleteTarget(evaluator),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  if (evaluatorsQuery.isError && isNotFound(evaluatorsQuery.error)) {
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

  return (
    <div className="flex flex-col gap-6">
      <TopbarAction>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <PlusIcon size={15} />
          New evaluator
        </Button>
      </TopbarAction>
      <PageHeader
        kicker={`Project ${padNumber(projectId)}`}
        title="Evaluators"
        description="Write the rubrics that judge model answers. Each evaluator stores its levels and an optional custom prompt."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <PlusIcon size={15} />
            New evaluator
          </Button>
        }
      />

      <DataTable
        data={evaluators}
        columns={columns}
        rowId={(evaluator) => String(evaluator.id)}
        caption="Evaluators of this project"
        total={evaluators.length}
        page={1}
        limit={Math.max(100, evaluators.length)}
        pages={1}
        onPageChange={() => undefined}
        onLimitChange={() => undefined}
        loading={evaluatorsQuery.isLoading}
        error={
          evaluatorsQuery.isError
            ? {
                message: describeError(evaluatorsQuery.error),
                nextStep: errorNextStep(evaluatorsQuery.error),
              }
            : null
        }
        onRetry={() => void evaluatorsQuery.refetch()}
        onRowClick={(evaluator) =>
          router.push(`/projects/${projectId}/evaluators/${evaluator.id}`)
        }
        hidePagination
        itemLabel="evaluators"
        mobilePrimaryColumnId="name"
        empty={
          <EmptyState
            kicker="No evaluators yet"
            message="Create an evaluator to score answers with your own rubric. It starts with two levels you can edit."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                New evaluator
              </Button>
            }
          />
        }
      />

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New evaluator"
        description="Name the rubric. You can add levels and a custom judge prompt after you create it."
      >
        {createOpen ? (
          <NewEvaluatorForm
            projectId={projectId}
            onClose={() => setCreateOpen(false)}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete evaluator"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}? Runs that use it keep their saved rubric.`
            : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="danger"
            pending={deleteEvaluator.isPending}
            onClick={confirmDelete}
          >
            Delete evaluator
          </Button>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
