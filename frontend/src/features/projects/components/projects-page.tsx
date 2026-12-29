"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ArrowRightIcon, MoreHorizontalIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  type ProjectSummary,
} from "@/lib/api/client";
import { formatDateTime, formatNumber, padNumber } from "@/lib/format";

import { useDeleteProject, useProjects } from "../queries";
import { CreateProjectDialog } from "./project-dialogs";

function ProjectCard({
  project,
  index,
  onDelete,
}: {
  project: ProjectSummary;
  index: number;
  onDelete: (project: ProjectSummary) => void;
}) {
  const router = useRouter();
  const stats = [
    { label: "Datasets", value: project.dataset_count },
    { label: "Cases", value: project.case_count },
    { label: "Runs", value: project.run_count },
  ];

  return (
    <article className="gk-panel flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="gk-tabular inline-flex h-8 items-center rounded-[10px] bg-mark-soft px-2.5 text-[12.5px] font-semibold text-mark-ink">
          {padNumber(index + 1)}
        </span>
        <DropdownMenu
          label={`Actions for ${project.name}`}
          trigger={<MoreHorizontalIcon size={17} />}
          items={[
            {
              id: "open",
              label: "Open",
              onSelect: () => router.push(`/projects/${project.id}`),
            },
            {
              id: "delete",
              label: "Delete",
              danger: true,
              onSelect: () => onDelete(project),
            },
          ]}
        />
      </div>

      <Link
        href={`/projects/${project.id}`}
        className="mt-3 block rounded-[8px] text-[20px] font-bold leading-[1.25] tracking-[-0.025em] text-ink underline-offset-4 hover:text-accent hover:underline"
      >
        {project.name}
      </Link>
      <p className="mt-1.5 line-clamp-2 min-h-[2.9em] max-w-[56ch] text-[13.5px] leading-[1.5] text-muted">
        {project.description ?? "No description yet."}
      </p>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-hairline pt-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-[12px] font-medium leading-[1.3] text-muted">
              {stat.label}
            </dt>
            <dd className="gk-tabular mt-1 text-[20px] font-bold leading-none tracking-[-0.02em] text-ink">
              {formatNumber(stat.value)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4">
        <p className="gk-tabular text-[12.5px] leading-[1.4] text-muted">
          {project.last_run_at
            ? `Last run ${formatDateTime(project.last_run_at)}`
            : "No runs yet"}
        </p>
        <Link
          href={`/projects/${project.id}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-1 text-[13px] font-semibold text-accent underline-offset-4 hover:underline"
        >
          Open project
          <ArrowRightIcon size={15} />
        </Link>
      </div>
    </article>
  );
}

export function ProjectsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const projectsQuery = useProjects();
  const deleteProject = useDeleteProject();
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);

  const projects = projectsQuery.data ?? [];

  function confirmDelete() {
    if (!deleteTarget) {
      return;
    }
    const target = deleteTarget;
    deleteProject.mutate(target.id, {
      onSuccess: () => {
        toast({ title: "Project deleted." });
        setDeleteTarget(null);
      },
      onError: (error) => {
        toast({
          title: "The project was not deleted.",
          description: describeError(error),
          tone: "danger",
        });
        setDeleteTarget(null);
      },
    });
  }

  const headerActions = (
    <>
      <Button variant="primary" onClick={() => setCreateOpen(true)}>
        New project
      </Button>
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <TopbarAction>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          New project
        </Button>
      </TopbarAction>
      <PageHeader
        kicker="Workspace"
        title="Projects"
        description="Group datasets, evaluators and judge runs in one place."
        actions={headerActions}
      />

      {projectsQuery.isError ? (
        <ErrorState
          message={describeError(projectsQuery.error)}
          nextStep={errorNextStep(projectsQuery.error)}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projectsQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
          {[0, 1].map((item) => (
            <div key={item} className="gk-panel flex flex-col gap-4 p-6">
              <Skeleton className="size-8 rounded-[10px]" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-2/3" />
              <div className="mt-3 grid grid-cols-3 gap-4 border-t border-hairline pt-4">
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-6 w-12" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="gk-panel">
          <EmptyState
            kicker="No projects yet"
            message="Create a project to add datasets, write a rubric and start judging answers."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                New project
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(project) => router.push(`/projects/${project.id}`)}
      />

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete project"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}? This removes its datasets, evaluators and runs.`
            : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="danger"
            pending={deleteProject.isPending}
            onClick={confirmDelete}
          >
            Delete project
          </Button>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
