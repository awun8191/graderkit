"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { MoreHorizontalIcon } from "@/components/ui/icons";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import {
  describeError,
  errorNextStep,
  type ProjectSummary,
} from "@/lib/api/client";
import { formatDateTime, formatNumber } from "@/lib/format";

import { useDeleteProject, useProjects } from "../queries";
import { CreateProjectDialog } from "./project-dialogs";

export function ProjectsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const projectsQuery = useProjects();
  const deleteProject = useDeleteProject();
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);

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

  const columns: DataTableColumn<ProjectSummary>[] = [
    {
      id: "name",
      header: "Name",
      cell: (project) => (
        <Link
          href={`/projects/${project.id}`}
          onClick={(event) => event.stopPropagation()}
          className="text-[14px] font-medium leading-[1.45] text-ink underline-offset-4 hover:text-accent hover:underline"
        >
          {project.name}
        </Link>
      ),
    },
    {
      id: "description",
      header: "Description",
      cell: (project) => (
        <p className="line-clamp-2 max-w-[44ch] text-[13px] leading-[1.45] text-ink-soft">
          {project.description ?? "-"}
        </p>
      ),
    },
    {
      id: "cases",
      header: "Cases",
      align: "right",
      cell: (project) => (
        <span className="gk-tabular font-mono text-[12px] text-ink">
          {formatNumber(project.case_count)}
        </span>
      ),
    },
    {
      id: "runs",
      header: "Runs",
      align: "right",
      cell: (project) => (
        <span className="gk-tabular font-mono text-[12px] text-ink">
          {formatNumber(project.run_count)}
        </span>
      ),
    },
    {
      id: "last-run",
      header: "Last run",
      cell: (project) => (
        <span className="gk-tabular font-mono text-[11px] leading-[1.4] text-muted">
          {project.last_run_at ? formatDateTime(project.last_run_at) : "-"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: false,
      cell: (project) => (
        <div className="flex justify-end">
          <DropdownMenu
            label={`Actions for ${project.name}`}
            trigger={<MoreHorizontalIcon size={16} />}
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
                onSelect: () => setDeleteTarget(project),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <TopbarAction>
        <Button size="small" variant="primary" onClick={() => setCreateOpen(true)}>
          New project
        </Button>
      </TopbarAction>
      <PageHeader
        kicker="Workspace"
        title="Projects"
        description="Group datasets, evaluators and runs in one project."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            New project
          </Button>
        }
      />

      <DataTable
        data={projectsQuery.data ?? []}
        columns={columns}
        rowId={(project) => String(project.id)}
        caption="Workspace projects"
        total={projectsQuery.data?.length ?? 0}
        page={1}
        limit={Math.max(100, projectsQuery.data?.length ?? 0)}
        pages={1}
        onPageChange={() => undefined}
        onLimitChange={() => undefined}
        loading={projectsQuery.isLoading}
        error={
          projectsQuery.isError
            ? {
                message: describeError(projectsQuery.error),
                nextStep: errorNextStep(projectsQuery.error),
              }
            : null
        }
        onRetry={() => void projectsQuery.refetch()}
        onRowClick={(project) => router.push(`/projects/${project.id}`)}
        hidePagination
        itemLabel="PROJECTS"
        mobilePrimaryColumnId="name"
        empty={
          <EmptyState
            kicker="No projects yet"
            message="Create a project to add datasets and judge runs."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                New project
              </Button>
            }
          />
        }
      />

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
          <Button variant="danger" pending={deleteProject.isPending} onClick={confirmDelete}>
            Delete project
          </Button>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>

      <div className="sr-only">
        <Link href="/projects" className={buttonClasses({ variant: "ghost" })}>
          Projects
        </Link>
      </div>
    </div>
  );
}
