import createClient, { type Middleware } from "openapi-fetch";

import type { components, paths } from "./schema";

export type Problem = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: { field?: string; message?: string }[];
};

export type ProblemFieldError = { field?: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly errors: ProblemFieldError[];

  constructor(problem: Problem, status: number) {
    const title = problem.title ?? "The request failed";
    const detail = problem.detail ?? "The API did not give a reason.";
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.errors = (problem.errors ?? []).map((item) => ({
      field: item.field,
      message: item.message ?? "This value is not valid.",
    }));
  }

  fieldError(field: string): string | undefined {
    return this.errors.find((item) => item.field === field)?.message;
  }
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.detail;
  }
  if (error instanceof TypeError) {
    return "The API did not answer. Start the API service and try again.";
  }
  if (error instanceof Error) {
    return "The request failed. Reload the page and try again.";
  }
  return "The request failed. Reload the page and try again.";
}

export function describeErrorWithNextStep(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return describeError(error);
  }
  return `${describeError(error)} ${errorNextStep(error)}`;
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function errorNextStep(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 423) {
      return "Unlock the vault and try again.";
    }
    if (error.status === 401) {
      return "Check the passphrase and try again.";
    }
    if (error.status === 404) {
      return "Reload the page and check the item still exists.";
    }
    if (error.status === 502) {
      if (error.title === "Provider error") {
        return "Check the provider key and test it again.";
      }
      return "Start the API service and try again.";
    }
    if (error.status === 409) {
      return "Reload the page to see the current state.";
    }
    if (error.status === 422) {
      return "Check the field values and try again.";
    }
    if (error.status >= 500) {
      return "Reload the page and try again.";
    }
  }
  return "Check the connection and try again.";
}

export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const contentType = response.headers.get("content-type") ?? "";
  let problem: Problem = {};
  if (
    contentType.includes("problem+json") ||
    contentType.includes("application/json")
  ) {
    try {
      problem = (await response.clone().json()) as Problem;
    } catch {
      problem = {};
    }
  }
  return new ApiError(problem, response.status);
}

export const problemMiddleware: Middleware = {
  async onResponse({ response }) {
    if (response.ok) {
      return response;
    }
    throw await apiErrorFromResponse(response);
  },
};

/**
 * The generated schema paths include the `/api/v1` prefix, so the client uses
 * the same origin as its base URL and requests go to `/api/v1/*`.
 *
 * The mock handler import sits behind a literal env check so a build with
 * NEXT_PUBLIC_USE_MOCKS unset drops the mock module from the bundle.
 */
export const api = createClient<paths>({
  baseUrl: "",
  ...(process.env.NEXT_PUBLIC_USE_MOCKS === "1"
    ? {
        fetch: async (request: Request): Promise<Response> => {
          const { handleMockRequest } = await import("@/lib/mocks/handler");
          return handleMockRequest(request);
        },
      }
    : {}),
});

api.use(problemMiddleware);

export type Schemas = components["schemas"];
export type VaultStatus = Schemas["VaultStatus"];
export type Provider = Schemas["Provider"];
export type ApiKey = Schemas["ApiKey"];
export type KeyTestResult = Schemas["KeyTestResult"];
export type ProviderModel = Schemas["ProviderModel"];
export type Project = Schemas["Project"];
export type ProjectSummary = Schemas["ProjectSummary"];
export type Evaluator = Schemas["Evaluator"];
export type Rubric = Schemas["Rubric"];
export type RubricLevel = Schemas["RubricLevel"];
export type Dataset = Schemas["Dataset"];
export type CsvPreview = Schemas["CsvPreview"];
export type ImportResult = Schemas["ImportResult"];
export type Case = Schemas["Case"];
export type Rating = Schemas["Rating"];
export type JudgeRun = Schemas["JudgeRun"];
export type JudgeRunDetail = Schemas["JudgeRunDetail"];
export type RunStats = Schemas["RunStats"];
export type Judgment = Schemas["Judgment"];
export type RunStatus = Schemas["RunStatus"];
export type JudgmentStatus = Schemas["JudgmentStatus"];
export type ProviderSlug = Schemas["ProviderSlug"];
export type ProblemDetail = Schemas["Problem"];

export type CaseListParams = {
  dataset_id?: number;
  q?: string;
  page?: number;
  limit?: number;
  sort?: "row_index" | "question" | "created_at" | "updated_at";
  order?: "asc" | "desc";
};

export type JudgmentListParams = {
  status?: JudgmentStatus;
  q?: string;
  page?: number;
  limit?: number;
  sort?: "row_index" | "score" | "created_at";
  order?: "asc" | "desc";
};
