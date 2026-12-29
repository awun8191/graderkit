import { api, type Evaluator, type Rubric } from "@/lib/api/client";

export type EvaluatorCreateInput = {
  name: string;
  kind: "instruction_alignment";
  rubric: Rubric;
  prompt_template?: string | null;
};

export type EvaluatorUpdateInput = {
  name?: string;
  rubric?: Rubric;
  prompt_template?: string | null;
};

export async function listEvaluators(projectId: number): Promise<Evaluator[]> {
  const { data } = await api.GET("/api/v1/projects/{project_id}/evaluators", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function getEvaluator(
  projectId: number,
  evaluatorId: number,
): Promise<Evaluator> {
  const { data } = await api.GET(
    "/api/v1/projects/{project_id}/evaluators/{evaluator_id}",
    { params: { path: { project_id: projectId, evaluator_id: evaluatorId } } },
  );
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function createEvaluator(
  projectId: number,
  input: EvaluatorCreateInput,
): Promise<Evaluator> {
  const { data } = await api.POST("/api/v1/projects/{project_id}/evaluators", {
    params: { path: { project_id: projectId } },
    body: input,
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function updateEvaluator(
  projectId: number,
  evaluatorId: number,
  input: EvaluatorUpdateInput,
): Promise<Evaluator> {
  const { data } = await api.PATCH(
    "/api/v1/projects/{project_id}/evaluators/{evaluator_id}",
    {
      params: { path: { project_id: projectId, evaluator_id: evaluatorId } },
      body: input,
    },
  );
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteEvaluator(
  projectId: number,
  evaluatorId: number,
): Promise<void> {
  await api.DELETE("/api/v1/projects/{project_id}/evaluators/{evaluator_id}", {
    params: { path: { project_id: projectId, evaluator_id: evaluatorId } },
  });
}
