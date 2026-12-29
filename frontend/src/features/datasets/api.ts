import {
  api,
  type Case,
  type CaseListParams,
  type CsvPreview,
  type Dataset,
  type ImportResult,
} from "@/lib/api/client";

export type CaseUpdateInput = {
  question?: string;
  ai_response?: string;
  system_prompt?: string | null;
  expected_output?: string | null;
};

export async function listDatasets(projectId: number): Promise<Dataset[]> {
  const { data } = await api.GET("/api/v1/projects/{project_id}/datasets", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function createDataset(projectId: number, name: string): Promise<Dataset> {
  const { data } = await api.POST("/api/v1/projects/{project_id}/datasets", {
    params: { path: { project_id: projectId } },
    body: { name },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteDataset(datasetId: number): Promise<void> {
  await api.DELETE("/api/v1/datasets/{dataset_id}", {
    params: { path: { dataset_id: datasetId } },
  });
}

export async function previewCsv(file: File): Promise<CsvPreview> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.POST("/api/v1/csv/preview", {
    body: form as unknown as { file: string },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export type ImportInput = {
  datasetId: number;
  file: File;
  questionColumn: string;
  responseColumn: string;
  systemPromptColumn?: string;
  expectedOutputColumn?: string;
  externalIdColumn?: string;
  hasHeader?: boolean;
};

export async function importCsv(input: ImportInput): Promise<ImportResult> {
  const form = new FormData();
  form.append("file", input.file);
  form.append("question_column", input.questionColumn);
  form.append("response_column", input.responseColumn);
  if (input.systemPromptColumn) {
    form.append("system_prompt_column", input.systemPromptColumn);
  }
  if (input.expectedOutputColumn) {
    form.append("expected_output_column", input.expectedOutputColumn);
  }
  if (input.externalIdColumn) {
    form.append("external_id_column", input.externalIdColumn);
  }
  form.append("has_header", String(input.hasHeader ?? true));
  const { data } = await api.POST("/api/v1/datasets/{dataset_id}/import", {
    params: { path: { dataset_id: input.datasetId } },
    body: form as unknown as {
      file: string;
      question_column: string;
      response_column: string;
      has_header: boolean;
    },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function exportDataset(datasetId: number): Promise<string> {
  const { data } = await api.GET("/api/v1/datasets/{dataset_id}/export", {
    params: { path: { dataset_id: datasetId } },
    parseAs: "text",
  });
  if (data === undefined) {
    throw new Error("The API returned an empty response.");
  }
  return typeof data === "string" ? data : JSON.stringify(data);
}

export type CasePage = {
  items: Case[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export async function listCases(
  projectId: number,
  params: CaseListParams,
): Promise<CasePage> {
  const { data } = await api.GET("/api/v1/projects/{project_id}/cases", {
    params: { path: { project_id: projectId }, query: params },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function getCase(caseId: number): Promise<Case> {
  const { data } = await api.GET("/api/v1/cases/{case_id}", {
    params: { path: { case_id: caseId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function updateCase(
  caseId: number,
  input: CaseUpdateInput,
): Promise<Case> {
  const { data } = await api.PATCH("/api/v1/cases/{case_id}", {
    params: { path: { case_id: caseId } },
    body: input,
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteCase(caseId: number): Promise<void> {
  await api.DELETE("/api/v1/cases/{case_id}", {
    params: { path: { case_id: caseId } },
  });
}
