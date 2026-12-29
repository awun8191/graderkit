import {
  api,
  type JudgeRun,
  type JudgeRunDetail,
  type Judgment,
  type JudgmentListParams,
} from "@/lib/api/client";

export type RunCreateInput = {
  evaluator_id: number;
  judge_key_id: number;
  judge_model: string;
  case_ids?: number[];
  temperature?: number;
};

export type JudgmentPage = {
  items: Judgment[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export async function listRuns(projectId: number): Promise<JudgeRun[]> {
  const { data } = await api.GET("/api/v1/projects/{project_id}/runs", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function getRun(runId: number): Promise<JudgeRunDetail> {
  const { data } = await api.GET("/api/v1/runs/{run_id}", {
    params: { path: { run_id: runId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function createRun(
  projectId: number,
  input: RunCreateInput,
): Promise<JudgeRun> {
  const { data } = await api.POST("/api/v1/projects/{project_id}/runs", {
    params: { path: { project_id: projectId } },
    body: { ...input, temperature: input.temperature ?? 0 },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteRun(runId: number): Promise<void> {
  await api.DELETE("/api/v1/runs/{run_id}", {
    params: { path: { run_id: runId } },
  });
}

export async function cancelRun(runId: number): Promise<JudgeRunDetail> {
  const { data } = await api.POST("/api/v1/runs/{run_id}/cancel", {
    params: { path: { run_id: runId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function resumeRun(runId: number): Promise<JudgeRunDetail> {
  const { data } = await api.POST("/api/v1/runs/{run_id}/resume", {
    params: { path: { run_id: runId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function listJudgments(
  runId: number,
  params: JudgmentListParams,
): Promise<JudgmentPage> {
  const { data } = await api.GET("/api/v1/runs/{run_id}/judgments", {
    params: { path: { run_id: runId }, query: params },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function exportRun(runId: number): Promise<string> {
  const { data } = await api.GET("/api/v1/runs/{run_id}/export", {
    params: { path: { run_id: runId } },
    parseAs: "text",
  });
  if (data === undefined) {
    throw new Error("The API returned an empty response.");
  }
  return typeof data === "string" ? data : JSON.stringify(data);
}
