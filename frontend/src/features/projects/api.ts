import {
  api,
  type Project,
  type ProjectSummary,
} from "@/lib/api/client";

export type ProjectCreateInput = {
  name: string;
  description?: string;
};

export type ProjectUpdateInput = {
  name?: string;
  description?: string | null;
  system_prompt?: string | null;
  judge_key_id?: number | null;
  judge_model?: string | null;
  default_evaluator_id?: number | null;
};

export async function listProjects(): Promise<ProjectSummary[]> {
  const { data } = await api.GET("/api/v1/projects");
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function createProject(input: ProjectCreateInput): Promise<Project> {
  const { data } = await api.POST("/api/v1/projects", { body: input });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function getProject(projectId: number): Promise<Project> {
  const { data } = await api.GET("/api/v1/projects/{project_id}", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function updateProject(
  projectId: number,
  input: ProjectUpdateInput,
): Promise<Project> {
  const { data } = await api.PATCH("/api/v1/projects/{project_id}", {
    params: { path: { project_id: projectId } },
    body: input,
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteProject(projectId: number): Promise<void> {
  await api.DELETE("/api/v1/projects/{project_id}", {
    params: { path: { project_id: projectId } },
  });
}
