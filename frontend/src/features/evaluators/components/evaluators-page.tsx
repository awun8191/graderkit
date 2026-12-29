"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PageHeader, SectionHeading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, describedBy } from "@/components/ui/form-controls";
import { MoreHorizontalIcon } from "@/components/ui/icons";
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
          invalid={Boolean(errors.name)}
          {...describedBy("evaluator-name", undefined, errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field
        id="evaluator-kind"
        label="Kind"
        helper="GraderKit adds two starter levels. Edit them after you create the evaluator."
      >
        <Input id="evaluator-kind" value="Instruction alignment" readOnly disabled />
      </Field>
      {serverError ? (
        <p role="alert" className="border border-danger bg-danger-soft px-3 py-2 text-[12px] leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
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
      header: "Name",
      cell: (evaluator) => (
        <Link
          href={`/projects/${projectId}/evaluators/${evaluator.id}`}
          onClick={(event) => event.stopPropagation()}
          className="text-[14px] font-medium leading-[1.45] text-ink underline-offset-4 hover:text-accent hover:underline"
        >
          {evaluator.name}
        </Link>
      ),
    },
    {
      id: "kind",
      header: "Kind",
      cell: () => <span className="text-[13px] text-ink-soft">Instruction alignment</span>,
    },
    {
      id: "levels",
      header: "Levels",
      align: "right",
      cell: (evaluator) => (
        <span className="gk-tabular font-mono text-[12px] text-ink">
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
          <span className="text-muted">-</span>
        ),
    },
    {
      id: "updated",
      header: "Updated",
      cell: (evaluator) => (
        <span className="gk-tabular font-mono text-[11px] leading-[1.4] text-muted">
          {formatDateTime(evaluator.updated_at)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: false,
      cell: (evaluator) => (
        <div className="flex justify-end">
          <DropdownMenu
            label={`Actions for ${evaluator.name}`}
            trigger={<MoreHorizontalIcon size={16} />}
            items={[
              {
                id: "open",
                label: "Open",
                onSelect: () => router.push(`/projects/${projectId}/evaluators/${evaluator.id}`),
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

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button size="small" variant="primary" onClick={() => setCreateOpen(true)}>
          New evaluator
        </Button>
      </TopbarAction>
      <PageHeader
        kicker={`Project / ${padNumber(projectId, 2)} / Evaluators`}
        title="Evaluators"
        description="Manage the rubrics that judge model answers."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            New evaluator
          </Button>
        }
      />

      <div className="flex flex-col gap-4">
        <SectionHeading
          kicker="Rubrics"
          title="Project evaluators"
          description="Each evaluator stores a rubric and an optional judge prompt."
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
          itemLabel="EVALUATORS"
          mobilePrimaryColumnId="name"
          empty={
            <EmptyState
              kicker="No evaluators yet"
              message="Create an evaluator to score answers with your rubric."
              action={
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  New evaluator
                </Button>
              }
            />
          }
        />
      </div>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New evaluator"
        description="Name the rubric. You can add levels and a custom judge prompt after you create it."
      >
        {createOpen ? (
          <NewEvaluatorForm projectId={projectId} onClose={() => setCreateOpen(false)} />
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
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="danger" pending={deleteEvaluator.isPending} onClick={confirmDelete}>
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
