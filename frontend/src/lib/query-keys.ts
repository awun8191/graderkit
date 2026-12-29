import type { CaseListParams, JudgmentListParams } from "./api/client";

export const queryKeys = {
  health: ["health"] as const,
  vault: ["vault"] as const,
  providers: ["providers"] as const,
  keys: ["keys"] as const,
  keyModels: (keyId: number) => ["keys", keyId, "models"] as const,
  projects: ["projects"] as const,
  project: (projectId: number) => ["project", projectId] as const,
  datasets: (projectId: number) => ["datasets", projectId] as const,
  cases: (projectId: number, params: CaseListParams) => ["cases", projectId, params] as const,
  case: (caseId: number) => ["case", caseId] as const,
  ratings: (caseId: number) => ["ratings", caseId] as const,
  evaluators: (projectId: number) => ["evaluators", projectId] as const,
  evaluator: (projectId: number, evaluatorId: number) =>
    ["evaluator", projectId, evaluatorId] as const,
  runs: (projectId: number) => ["runs", projectId] as const,
  run: (runId: number) => ["run", runId] as const,
  judgments: (runId: number, params: JudgmentListParams) =>
    ["judgments", runId, params] as const,
};
