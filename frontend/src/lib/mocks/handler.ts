import type {
  ApiKey,
  Case,
  CsvPreview,
  Dataset,
  Evaluator,
  ImportResult,
  JudgeRun,
  JudgeRunDetail,
  Judgment,
  KeyTestResult,
  Problem,
  ProviderModel,
  Rating,
  RunStats,
  RubricLevel,
} from "@/lib/api/client";

import {
  createInitialState,
  hashValue,
  round2,
  type MockState,
  type StoredJudgment,
} from "./fixtures";

let state: MockState | null = null;

function getState(): MockState {
  if (!state) {
    state = createInitialState();
  }
  return state;
}

export function resetMockState(): void {
  state = createInitialState();
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function problem(
  status: number,
  title: string,
  detail: string,
  errors?: { field?: string; message: string }[],
): Response {
  const body: Problem = { type: "about:blank", title, status, detail, errors };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/problem+json" },
  });
}

const notFound = (detail: string) => problem(404, "Not found", detail);
const vaultLocked = () =>
  problem(423, "Vault locked", "Unlock the vault to use stored keys.");
const conflict = (detail: string) => problem(409, "Conflict", detail);
const validation = (
  detail: string,
  errors?: { field?: string; message: string }[],
) => problem(422, "Validation failed", detail, errors);

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const value = (await request.json()) as unknown;
    if (value && typeof value === "object") {
      return value as Record<string, unknown>;
    }
  } catch {
    // Fall through to an empty object. The route validates the fields.
  }
  return {};
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function latestRating(mock: MockState, caseId: number): Rating | null {
  const items = mock.ratings
    .filter((rating) => rating.case_id === caseId)
    .sort((a, b) => {
      if (a.created_at === b.created_at) {
        return a.id - b.id;
      }
      return a.created_at < b.created_at ? -1 : 1;
    });
  return items.length > 0 ? items[items.length - 1] : null;
}

function caseOrNull(mock: MockState, caseId: number): Case | null {
  return mock.cases.find((item) => item.id === caseId) ?? null;
}

type EnrichedJudgment = Judgment & {
  case: {
    case_id: number;
    external_id: string | null;
    row_index: number;
    question: string;
    ai_response: string;
    system_prompt: string | null;
  };
};

function enrichJudgment(mock: MockState, stored: StoredJudgment): EnrichedJudgment {
  const caseItem = caseOrNull(mock, stored.case_id);
  const rating = latestRating(mock, stored.case_id);
  return {
    ...stored,
    human_score: rating?.score ?? null,
    human_label: rating?.label ?? null,
    case: caseItem
      ? {
          case_id: caseItem.id,
          external_id: caseItem.external_id ?? null,
          row_index: caseItem.row_index,
          question: caseItem.question,
          ai_response: caseItem.ai_response,
          system_prompt: caseItem.system_prompt ?? null,
        }
      : {
          case_id: stored.case_id,
          external_id: null,
          row_index: 0,
          question: "This case is no longer in the project.",
          ai_response: "",
          system_prompt: null,
        },
  };
}

function computeStats(mock: MockState, runId: number): RunStats {
  const items = mock.judgments.filter((item) => item.run_id === runId);
  const completed = items.filter((item) => item.status === "completed");
  const failed = items.filter((item) => item.status === "failed").length;
  const pending = items.filter((item) => item.status === "pending").length;
  const scores = completed
    .map((item) => item.score)
    .filter((score): score is number => typeof score === "number");
  const meanScore = scores.length > 0 ? round2(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const labelCounts: Record<string, number> = {};
  for (const item of completed) {
    if (item.label) {
      labelCounts[item.label] = (labelCounts[item.label] ?? 0) + 1;
    }
  }
  let humanRated = 0;
  const gaps: number[] = [];
  for (const item of completed) {
    const rating = latestRating(mock, item.case_id);
    if (rating && typeof rating.score === "number") {
      humanRated += 1;
      if (typeof item.score === "number") {
        gaps.push(Math.abs(item.score - rating.score));
      }
    }
  }
  const humanGap =
    gaps.length > 0 ? round2(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  return {
    total_items: items.length,
    completed_items: completed.length,
    failed_items: failed,
    pending_items: pending,
    mean_score: meanScore,
    label_counts: labelCounts,
    human_rated_items: humanRated,
    human_mean_abs_diff: humanGap,
  };
}

function advanceRuns(mock: MockState): void {
  for (const run of mock.runs) {
    if (run.status === "pending") {
      run.status = "running";
      run.started_at = run.started_at ?? new Date().toISOString();
      continue;
    }
    if (run.status !== "running") {
      continue;
    }
    const items = mock.judgments
      .filter((item) => item.run_id === run.id)
      .sort((a, b) => a.id - b.id);
    const nextPending = items.find((item) => item.status === "pending");
    const evaluator = mock.evaluators.find((item) => item.id === run.evaluator_id);
    if (nextPending && evaluator) {
      const levels = evaluator.rubric.levels;
      const roll = hashValue(nextPending.id * 7 + 1);
      const index = roll < 0.1 ? 0 : roll < 0.35 ? 1 : roll < 0.78 ? 2 : levels.length - 1;
      const level = levels[Math.min(index, levels.length - 1)];
      nextPending.status = "completed";
      nextPending.score = level.score;
      nextPending.label = level.label;
      nextPending.explanation = `The answer is scored as ${level.label}. The judge checked the system instruction and the policy.`;
      nextPending.latency_ms = 900 + Math.round(hashValue(nextPending.id) * 1400);
      nextPending.input_tokens = 1050;
      nextPending.output_tokens = 130;
      nextPending.completed_at = new Date().toISOString();
    } else if (!nextPending) {
      const stats = computeStats(mock, run.id);
      run.completed_items = stats.completed_items;
      run.failed_items = stats.failed_items;
      run.status = stats.completed_items > 0 ? "completed" : "failed";
      run.finished_at = new Date().toISOString();
    }
    if (run.status === "running") {
      const counts = computeStats(mock, run.id);
      run.completed_items = counts.completed_items;
      run.failed_items = counts.failed_items;
      if (counts.pending_items === 0) {
        run.status = counts.completed_items > 0 ? "completed" : "failed";
        run.finished_at = new Date().toISOString();
      }
    }
  }
}

function projectSummary(mock: MockState, projectId: number) {
  const project = mock.projects.find((item) => item.id === projectId);
  if (!project) {
    return null;
  }
  const datasets = mock.datasets.filter((item) => item.project_id === projectId);
  const cases = mock.cases.filter((item) =>
    datasets.some((dataset) => dataset.id === item.dataset_id),
  );
  const runs = mock.runs.filter((item) => item.project_id === projectId);
  const lastRun = [...runs].sort((a, b) =>
    a.created_at === b.created_at ? b.id - a.id : a.created_at < b.created_at ? 1 : -1,
  )[0];
  return {
    ...project,
    dataset_count: datasets.length,
    case_count: cases.length,
    run_count: runs.length,
    last_run_at: lastRun?.created_at ?? null,
  };
}

function paginate<T>(items: T[], pageRaw: string | null, limitRaw: string | null) {
  const page = Math.max(1, Number(pageRaw ?? "1") || 1);
  const limit = Math.min(100, Math.max(1, Number(limitRaw ?? "25") || 25));
  const total = items.length;
  const pages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  return { items: items.slice(start, start + limit), total, page, limit, pages };
}

function sortDirection(order: string | null): number {
  return order === "desc" ? -1 : 1;
}

function csvEscape(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (inQuotes) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

function parseCsvText(text: string) {
  const cleaned = text.replace(/^\uFEFF/, "");
  const lines = cleaned.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { columns: [] as string[], rows: [] as Record<string, string>[] };
  }
  const columns = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};
    columns.forEach((column, index) => {
      row[column] = cells[index] ?? "";
    });
    return row;
  });
  return { columns, rows };
}

async function readCsvFile(form: FormData): Promise<{ file: File | null; text: string }> {
  const file = form.get("file");
  if (!file || typeof file === "string") {
    return { file: null, text: "" };
  }
  const text = await file.text();
  return { file, text };
}

function keyModels(mock: MockState, key: ApiKey): ProviderModel[] {
  return mock.providerModels[key.provider] ?? [];
}

function validatePassphrase(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 10) {
    return "The passphrase must have at least 10 characters.";
  }
  if (value.length > 200) {
    return "The passphrase must have at most 200 characters.";
  }
  return null;
}

function parseId(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

export async function handleMockRequest(input: Request | string): Promise<Response> {
  const request = typeof input === "string" ? new Request(input) : input;
  const url = new URL(request.url, "http://mock.local");
  const method = request.method.toUpperCase();
  let path = url.pathname;
  if (path.startsWith("/api/v1")) {
    path = path.slice("/api/v1".length);
  }
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }

  await sleep(35);
  const mock = getState();

  // System
  if (method === "GET" && path === "/health") {
    return json({ status: "ok", version: "0.1.0" });
  }

  // Vault
  if (method === "GET" && path === "/vault/status") {
    return json({ initialized: mock.vault.initialized, unlocked: mock.vault.unlocked });
  }
  if (method === "POST" && path === "/vault/setup") {
    if (mock.vault.initialized) {
      return conflict("The vault already exists. Unlock it with the passphrase.");
    }
    const body = await readJson(request);
    const message = validatePassphrase(body.passphrase);
    if (message) {
      return validation("The request has an invalid field.", [
        { field: "passphrase", message },
      ]);
    }
    mock.vault = {
      initialized: true,
      unlocked: true,
      passphrase: String(body.passphrase),
    };
    return json({ initialized: true, unlocked: true }, 201);
  }
  if (method === "POST" && path === "/vault/unlock") {
    if (!mock.vault.initialized) {
      return notFound("The vault does not exist. Set up the vault first.");
    }
    const body = await readJson(request);
    const message = validatePassphrase(body.passphrase);
    if (message) {
      return validation("The request has an invalid field.", [
        { field: "passphrase", message },
      ]);
    }
    if (String(body.passphrase) !== mock.vault.passphrase) {
      return problem(401, "Invalid passphrase", "The passphrase is not correct. Check the passphrase and try again.");
    }
    mock.vault.unlocked = true;
    return json({ initialized: true, unlocked: true });
  }
  if (method === "POST" && path === "/vault/lock") {
    mock.vault.unlocked = false;
    return json({ initialized: mock.vault.initialized, unlocked: false });
  }

  // Providers
  if (method === "GET" && path === "/providers") {
    return json({ items: mock.providers });
  }

  // Keys
  if (method === "GET" && path === "/keys") {
    return json({ items: mock.keys });
  }
  if (method === "POST" && path === "/keys") {
    if (!mock.vault.unlocked) {
      return vaultLocked();
    }
    const body = await readJson(request);
    const provider = String(body.provider ?? "");
    const label = String(body.label ?? "").trim();
    const apiKey = String(body.api_key ?? "");
    const errors: { field: string; message: string }[] = [];
    if (!mock.providers.some((item) => item.slug === provider)) {
      errors.push({ field: "provider", message: "Choose a supported provider." });
    }
    if (label.length < 1 || label.length > 60) {
      errors.push({ field: "label", message: "The label must have 1 to 60 characters." });
    }
    if (apiKey.length < 8 || apiKey.length > 500) {
      errors.push({ field: "api_key", message: "The key must have 8 to 500 characters." });
    }
    if (errors.length > 0) {
      return validation("The request has an invalid field.", errors);
    }
    const created: ApiKey = {
      id: mock.nextIds.key++,
      provider: provider as ApiKey["provider"],
      label,
      hint: `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}`,
      created_at: new Date().toISOString(),
      last_tested_at: null,
      last_test_ok: null,
      last_error: null,
    };
    mock.keys.push(created);
    return json(created, 201);
  }
  const keyTestMatch = /^\/keys\/(\d+)\/test$/.exec(path);
  if (method === "POST" && keyTestMatch) {
    if (!mock.vault.unlocked) {
      return vaultLocked();
    }
    const keyId = parseId(keyTestMatch[1]);
    const key = mock.keys.find((item) => item.id === keyId);
    if (!key) {
      return notFound("The key does not exist.");
    }
    const ok = key.id !== 2;
    const result: KeyTestResult = ok
      ? {
          ok: true,
          model_count: keyModels(mock, key).length,
          latency_ms: 388 + (key.id % 3) * 24,
          error: null,
        }
      : {
          ok: false,
          model_count: 0,
          latency_ms: 182,
          error: "The provider returned HTTP 401 for the model list.",
        };
    key.last_tested_at = new Date().toISOString();
    key.last_test_ok = ok;
    key.last_error = result.error ?? null;
    return json(result);
  }
  const keyModelsMatch = /^\/keys\/(\d+)\/models$/.exec(path);
  if (method === "GET" && keyModelsMatch) {
    if (!mock.vault.unlocked) {
      return vaultLocked();
    }
    const keyId = parseId(keyModelsMatch[1]);
    const key = mock.keys.find((item) => item.id === keyId);
    if (!key) {
      return notFound("The key does not exist.");
    }
    return json({ items: keyModels(mock, key) });
  }
  const keyMatch = /^\/keys\/(\d+)$/.exec(path);
  if (keyMatch) {
    const keyId = parseId(keyMatch[1]);
    const key = mock.keys.find((item) => item.id === keyId);
    if (method === "DELETE") {
      if (!key) {
        return notFound("The key does not exist.");
      }
      const usedByProject = mock.projects.some((project) => project.judge_key_id === key.id);
      const usedByRun = mock.runs.some((run) => run.judge_key_id === key.id);
      if (usedByProject || usedByRun) {
        return conflict("A project or run uses this key. Select a new judge key first.");
      }
      mock.keys = mock.keys.filter((item) => item.id !== key.id);
      return new Response(null, { status: 204 });
    }
  }

  // Projects
  if (method === "GET" && path === "/projects") {
    const items = mock.projects.map((project) => projectSummary(mock, project.id));
    return json({ items: items.filter(Boolean) });
  }
  if (method === "POST" && path === "/projects") {
    const body = await readJson(request);
    const name = String(body.name ?? "").trim();
    const description = body.description === undefined ? null : String(body.description ?? "").trim() || null;
    if (name.length < 1 || name.length > 80) {
      return validation("The request has an invalid field.", [
        { field: "name", message: "The name must have 1 to 80 characters." },
      ]);
    }
    if (description && description.length > 500) {
      return validation("The request has an invalid field.", [
        { field: "description", message: "The description must have at most 500 characters." },
      ]);
    }
    const now = new Date().toISOString();
    const project = {
      id: mock.nextIds.project++,
      name,
      description,
      system_prompt: null,
      judge_key_id: null,
      judge_model: null,
      default_evaluator_id: null,
      created_at: now,
      updated_at: now,
    };
    mock.projects.push(project);
    return json(project, 201);
  }
  const projectMatch = /^\/projects\/(\d+)$/.exec(path);
  if (projectMatch) {
    const projectId = parseId(projectMatch[1]);
    const project = mock.projects.find((item) => item.id === projectId);
    if (!project) {
      return notFound("The project does not exist.");
    }
    if (method === "GET") {
      return json({
        id: project.id,
        name: project.name,
        description: project.description,
        system_prompt: project.system_prompt,
        judge_key_id: project.judge_key_id,
        judge_model: project.judge_model,
        default_evaluator_id: project.default_evaluator_id,
        created_at: project.created_at,
        updated_at: project.updated_at,
      });
    }
    if (method === "PATCH") {
      const body = await readJson(request);
      const errors: { field: string; message: string }[] = [];
      if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (name.length < 1 || name.length > 80) {
          errors.push({ field: "name", message: "The name must have 1 to 80 characters." });
        } else {
          project.name = name;
        }
      }
      if (body.description !== undefined) {
        const description = body.description === null ? null : String(body.description).trim() || null;
        if (description && description.length > 500) {
          errors.push({ field: "description", message: "The description must have at most 500 characters." });
        } else {
          project.description = description;
        }
      }
      if (body.system_prompt !== undefined) {
        const prompt = body.system_prompt === null ? null : String(body.system_prompt);
        if (prompt && prompt.length > 20000) {
          errors.push({ field: "system_prompt", message: "The prompt must have at most 20000 characters." });
        } else {
          project.system_prompt = prompt && prompt.trim() ? prompt : null;
        }
      }
      if (body.judge_key_id !== undefined) {
        const value = body.judge_key_id;
        if (value === null) {
          project.judge_key_id = null;
        } else {
          const keyId = Number(value);
          if (!mock.keys.some((key) => key.id === keyId)) {
            errors.push({ field: "judge_key_id", message: "Choose a stored key." });
          } else {
            project.judge_key_id = keyId;
          }
        }
      }
      if (body.judge_model !== undefined) {
        const value = body.judge_model;
        if (value === null || value === "") {
          project.judge_model = null;
        } else {
          const model = String(value);
          if (model.length > 200) {
            errors.push({ field: "judge_model", message: "The model ID must have at most 200 characters." });
          } else {
            project.judge_model = model;
          }
        }
      }
      if (body.default_evaluator_id !== undefined) {
        const value = body.default_evaluator_id;
        if (value === null) {
          project.default_evaluator_id = null;
        } else {
          const evaluatorId = Number(value);
          const evaluator = mock.evaluators.find(
            (item) => item.id === evaluatorId && item.project_id === projectId,
          );
          if (!evaluator) {
            errors.push({ field: "default_evaluator_id", message: "Choose an evaluator from this project." });
          } else {
            project.default_evaluator_id = evaluatorId;
          }
        }
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      project.updated_at = new Date().toISOString();
      return json(project);
    }
    if (method === "DELETE") {
      const hasActiveRun = mock.runs.some(
        (run) => run.project_id === projectId && (run.status === "pending" || run.status === "running"),
      );
      if (hasActiveRun) {
        return conflict("An active run uses this project. Cancel the run before you delete the project.");
      }
      const datasetIds = mock.datasets
        .filter((item) => item.project_id === projectId)
        .map((item) => item.id);
      const runIds = mock.runs.filter((item) => item.project_id === projectId).map((item) => item.id);
      const caseIds = mock.cases
        .filter((item) => datasetIds.includes(item.dataset_id))
        .map((item) => item.id);
      mock.projects = mock.projects.filter((item) => item.id !== projectId);
      mock.datasets = mock.datasets.filter((item) => !datasetIds.includes(item.id));
      mock.cases = mock.cases.filter((item) => !caseIds.includes(item.id));
      mock.ratings = mock.ratings.filter((item) => !caseIds.includes(item.case_id));
      mock.evaluators = mock.evaluators.filter((item) => item.project_id !== projectId);
      mock.runs = mock.runs.filter((item) => !runIds.includes(item.id));
      mock.judgments = mock.judgments.filter((item) => !runIds.includes(item.run_id));
      return new Response(null, { status: 204 });
    }
  }

  // Evaluators
  const evaluatorsMatch = /^\/projects\/(\d+)\/evaluators$/.exec(path);
  if (evaluatorsMatch) {
    const projectId = parseId(evaluatorsMatch[1]);
    const project = mock.projects.find((item) => item.id === projectId);
    if (!project) {
      return notFound("The project does not exist.");
    }
    if (method === "GET") {
      return json({ items: mock.evaluators.filter((item) => item.project_id === projectId) });
    }
    if (method === "POST") {
      const body = await readJson(request);
      const name = String(body.name ?? "").trim();
      const kind = String(body.kind ?? "");
      const rubric = body.rubric as Evaluator["rubric"] | undefined;
      const errors: { field: string; message: string }[] = [];
      if (name.length < 1 || name.length > 80) {
        errors.push({ field: "name", message: "The name must have 1 to 80 characters." });
      }
      if (kind !== "instruction_alignment") {
        errors.push({ field: "kind", message: "Only instruction_alignment is supported." });
      }
      if (!rubric || !Array.isArray(rubric.levels)) {
        errors.push({ field: "rubric", message: "Add at least two rubric levels." });
      } else {
        validateRubric(rubric.levels, errors);
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      const now = new Date().toISOString();
      const created: Evaluator = {
        id: mock.nextIds.evaluator++,
        project_id: projectId,
        name,
        kind: "instruction_alignment",
        rubric: { levels: rubric!.levels },
        prompt_template: body.prompt_template ? String(body.prompt_template) : null,
        created_at: now,
        updated_at: now,
      };
      mock.evaluators.push(created);
      return json(created, 201);
    }
  }
  const evaluatorMatch = /^\/projects\/(\d+)\/evaluators\/(\d+)$/.exec(path);
  if (evaluatorMatch) {
    const projectId = parseId(evaluatorMatch[1]);
    const evaluatorId = parseId(evaluatorMatch[2]);
    const evaluator = mock.evaluators.find(
      (item) => item.id === evaluatorId && item.project_id === projectId,
    );
    if (!evaluator) {
      return notFound("The evaluator does not exist.");
    }
    if (method === "GET") {
      return json(evaluator);
    }
    if (method === "PATCH") {
      const body = await readJson(request);
      const errors: { field: string; message: string }[] = [];
      if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (name.length < 1 || name.length > 80) {
          errors.push({ field: "name", message: "The name must have 1 to 80 characters." });
        } else {
          evaluator.name = name;
        }
      }
      if (body.rubric !== undefined) {
        const rubric = body.rubric as Evaluator["rubric"];
        if (!rubric || !Array.isArray(rubric.levels)) {
          errors.push({ field: "rubric", message: "Add at least two rubric levels." });
        } else {
          validateRubric(rubric.levels, errors);
          if (errors.length === 0) {
            evaluator.rubric = { levels: rubric.levels };
          }
        }
      }
      if (body.prompt_template !== undefined) {
        const template =
          body.prompt_template === null ? null : String(body.prompt_template).trim() || null;
        if (template && template.length > 20000) {
          errors.push({ field: "prompt_template", message: "The prompt must have at most 20000 characters." });
        } else {
          evaluator.prompt_template = template;
        }
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      evaluator.updated_at = new Date().toISOString();
      return json(evaluator);
    }
    if (method === "DELETE") {
      if (mock.runs.some((run) => run.evaluator_id === evaluatorId)) {
        return conflict("A run uses this evaluator. Delete the run first.");
      }
      mock.evaluators = mock.evaluators.filter((item) => item.id !== evaluatorId);
      const project = mock.projects.find((item) => item.id === projectId);
      if (project && project.default_evaluator_id === evaluatorId) {
        project.default_evaluator_id = null;
      }
      return new Response(null, { status: 204 });
    }
  }

  // Datasets and CSV
  const datasetsMatch = /^\/projects\/(\d+)\/datasets$/.exec(path);
  if (datasetsMatch) {
    const projectId = parseId(datasetsMatch[1]);
    const project = mock.projects.find((item) => item.id === projectId);
    if (!project) {
      return notFound("The project does not exist.");
    }
    if (method === "GET") {
      return json({ items: mock.datasets.filter((item) => item.project_id === projectId) });
    }
    if (method === "POST") {
      const body = await readJson(request);
      const name = String(body.name ?? "").trim();
      if (name.length < 1 || name.length > 80) {
        return validation("The request has an invalid field.", [
          { field: "name", message: "The name must have 1 to 80 characters." },
        ]);
      }
      const created: Dataset = {
        id: mock.nextIds.dataset++,
        project_id: projectId,
        name,
        source_filename: null,
        case_count: 0,
        created_at: new Date().toISOString(),
      };
      mock.datasets.push(created);
      return json(created, 201);
    }
  }
  if (method === "POST" && path === "/csv/preview") {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return validation("The request must include a CSV file.", [
        { field: "file", message: "Choose a CSV file." },
      ]);
    }
    const { file, text } = await readCsvFile(form);
    if (!file) {
      return validation("The request must include a CSV file.", [
        { field: "file", message: "Choose a CSV file." },
      ]);
    }
    if (file.size > 10 * 1024 * 1024) {
      return problem(413, "File too large", "The file is more than 10 MB. Split the file and import each part.");
    }
    const parsed = parseCsvText(text);
    if (parsed.columns.length === 0) {
      return validation("The CSV file has no columns.", [
        { field: "file", message: "The file is empty. Choose a CSV file with a header row." },
      ]);
    }
    const preview: CsvPreview = {
      delimiter: ",",
      encoding: "utf-8",
      columns: parsed.columns,
      row_count: parsed.rows.length,
      sample_rows: parsed.rows.slice(0, 5),
    };
    return json(preview);
  }
  const importMatch = /^\/datasets\/(\d+)\/import$/.exec(path);
  if (method === "POST" && importMatch) {
    const datasetId = parseId(importMatch[1]);
    const dataset = mock.datasets.find((item) => item.id === datasetId);
    if (!dataset) {
      return notFound("The dataset does not exist.");
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return validation("The request must include a CSV file.");
    }
    const { file, text } = await readCsvFile(form);
    if (!file) {
      return validation("The request must include a CSV file.", [
        { field: "file", message: "Choose a CSV file." },
      ]);
    }
    if (file.size > 10 * 1024 * 1024) {
      return problem(413, "File too large", "The file is more than 10 MB. Split the file and import each part.");
    }
    const parsed = parseCsvText(text);
    const questionColumn = String(form.get("question_column") ?? "");
    const responseColumn = String(form.get("response_column") ?? "");
    const errors: { field: string; message: string }[] = [];
    if (!parsed.columns.includes(questionColumn)) {
      errors.push({ field: "question_column", message: "Choose the question column." });
    }
    if (!parsed.columns.includes(responseColumn)) {
      errors.push({ field: "response_column", message: "Choose the response column." });
    }
    if (errors.length > 0) {
      return validation("The request has an invalid field.", errors);
    }
    const systemPromptColumn = String(form.get("system_prompt_column") ?? "");
    const expectedColumn = String(form.get("expected_output_column") ?? "");
    const externalColumn = String(form.get("external_id_column") ?? "");
    const skipped: { row: number; message: string }[] = [];
    let imported = 0;
    let nextRowIndex =
      mock.cases
        .filter((item) => item.dataset_id === datasetId)
        .reduce((max, item) => Math.max(max, item.row_index), 0) + 1;
    const now = new Date().toISOString();
    parsed.rows.forEach((row, index) => {
      const question = (row[questionColumn] ?? "").trim();
      const response = (row[responseColumn] ?? "").trim();
      if (!question) {
        skipped.push({ row: index + 1, message: "The question is empty." });
        return;
      }
      if (!response) {
        skipped.push({ row: index + 1, message: "The response is empty." });
        return;
      }
      const caseItem: Case = {
        id: mock.nextIds.case++,
        dataset_id: datasetId,
        external_id: (externalColumn ? row[externalColumn] : "") || `ROW-${nextRowIndex}`,
        row_index: nextRowIndex,
        question,
        ai_response: response,
        system_prompt: (systemPromptColumn ? row[systemPromptColumn] : "") || null,
        expected_output: (expectedColumn ? row[expectedColumn] : "") || null,
        metadata: {},
        created_at: now,
      };
      nextRowIndex += 1;
      mock.cases.push(caseItem);
      imported += 1;
    });
    dataset.case_count = mock.cases.filter((item) => item.dataset_id === datasetId).length;
    if (dataset.source_filename === null) {
      dataset.source_filename = file.name;
    }
    const result: ImportResult = {
      dataset_id: datasetId,
      imported,
      skipped: skipped.length,
      errors: skipped,
      case_count: dataset.case_count,
    };
    return json(result);
  }
  const datasetMatch = /^\/datasets\/(\d+)$/.exec(path);
  if (datasetMatch) {
    const datasetId = parseId(datasetMatch[1]);
    const dataset = mock.datasets.find((item) => item.id === datasetId);
    if (method === "GET") {
      if (!dataset) {
        return notFound("The dataset does not exist.");
      }
      return json(dataset);
    }
    if (method === "DELETE") {
      if (!dataset) {
        return notFound("The dataset does not exist.");
      }
      const caseIds = mock.cases.filter((item) => item.dataset_id === datasetId).map((item) => item.id);
      const hasJudgments = mock.judgments.some((item) => caseIds.includes(item.case_id));
      if (hasJudgments) {
        return conflict("The dataset has judgments. Delete the runs that use it first.");
      }
      mock.datasets = mock.datasets.filter((item) => item.id !== datasetId);
      mock.cases = mock.cases.filter((item) => item.dataset_id !== datasetId);
      mock.ratings = mock.ratings.filter((item) => !caseIds.includes(item.case_id));
      return new Response(null, { status: 204 });
    }
  }
  const datasetExportMatch = /^\/datasets\/(\d+)\/export$/.exec(path);
  if (method === "GET" && datasetExportMatch) {
    const datasetId = parseId(datasetExportMatch[1]);
    const dataset = mock.datasets.find((item) => item.id === datasetId);
    if (!dataset) {
      return notFound("The dataset does not exist.");
    }
    const cases = mock.cases
      .filter((item) => item.dataset_id === datasetId)
      .sort((a, b) => a.row_index - b.row_index);
    const header = [
      "row_index",
      "external_id",
      "question",
      "ai_response",
      "system_prompt",
      "expected_output",
    ];
    const lines = [header.join(",")];
    for (const item of cases) {
      lines.push(
        [
          item.row_index,
          item.external_id ?? "",
          item.question,
          item.ai_response,
          item.system_prompt ?? "",
          item.expected_output ?? "",
        ]
          .map(csvEscape)
          .join(","),
      );
    }
    return new Response(lines.join("\n"), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${dataset.source_filename ?? `dataset-${datasetId}-cases.csv`}"`,
      },
    });
  }

  // Cases
  const casesMatch = /^\/projects\/(\d+)\/cases$/.exec(path);
  if (method === "GET" && casesMatch) {
    const projectId = parseId(casesMatch[1]);
    const project = mock.projects.find((item) => item.id === projectId);
    if (!project) {
      return notFound("The project does not exist.");
    }
    const datasetIds = mock.datasets
      .filter((item) => item.project_id === projectId)
      .map((item) => item.id);
    let items = mock.cases.filter((item) => datasetIds.includes(item.dataset_id));
    const datasetFilter = url.searchParams.get("dataset_id");
    if (datasetFilter) {
      const id = Number(datasetFilter);
      items = items.filter((item) => item.dataset_id === id);
    }
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    if (q) {
      items = items.filter(
        (item) =>
          item.question.toLowerCase().includes(q) ||
          item.ai_response.toLowerCase().includes(q),
      );
    }
    const sort = url.searchParams.get("sort") ?? "row_index";
    const direction = sortDirection(url.searchParams.get("order"));
    items = [...items].sort((a, b) => {
      if (sort === "question") {
        return a.question.localeCompare(b.question) * direction;
      }
      if (sort === "created_at") {
        return (a.created_at < b.created_at ? -1 : 1) * direction;
      }
      if (sort === "updated_at") {
        return (a.created_at < b.created_at ? -1 : 1) * direction;
      }
      if (a.dataset_id !== b.dataset_id) {
        return (a.dataset_id - b.dataset_id) * direction;
      }
      return (a.row_index - b.row_index) * direction;
    });
    const result = paginate(
      items,
      url.searchParams.get("page"),
      url.searchParams.get("limit"),
    );
    return json(result);
  }
  const caseMatch = /^\/cases\/(\d+)$/.exec(path);
  if (caseMatch) {
    const caseId = parseId(caseMatch[1]);
    const caseItem = mock.cases.find((item) => item.id === caseId);
    if (!caseItem) {
      return notFound("The case does not exist.");
    }
    if (method === "GET") {
      return json(caseItem);
    }
    if (method === "PATCH") {
      const body = await readJson(request);
      const errors: { field: string; message: string }[] = [];
      if (body.question !== undefined) {
        const question = String(body.question).trim();
        if (question.length < 1 || question.length > 20000) {
          errors.push({ field: "question", message: "The question must have 1 to 20000 characters." });
        } else {
          caseItem.question = question;
        }
      }
      if (body.ai_response !== undefined) {
        const response = String(body.ai_response).trim();
        if (response.length < 1 || response.length > 50000) {
          errors.push({ field: "ai_response", message: "The response must have 1 to 50000 characters." });
        } else {
          caseItem.ai_response = response;
        }
      }
      if (body.system_prompt !== undefined) {
        caseItem.system_prompt =
          body.system_prompt === null ? null : String(body.system_prompt).trim() || null;
      }
      if (body.expected_output !== undefined) {
        caseItem.expected_output =
          body.expected_output === null ? null : String(body.expected_output).trim() || null;
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      return json(caseItem);
    }
    if (method === "DELETE") {
      if (mock.judgments.some((item) => item.case_id === caseId)) {
        return conflict("This case has judgments. Delete the run that uses it first.");
      }
      mock.cases = mock.cases.filter((item) => item.id !== caseId);
      mock.ratings = mock.ratings.filter((item) => item.case_id !== caseId);
      const dataset = mock.datasets.find((item) => item.id === caseItem.dataset_id);
      if (dataset) {
        dataset.case_count = mock.cases.filter((item) => item.dataset_id === dataset.id).length;
      }
      return new Response(null, { status: 204 });
    }
  }

  // Ratings
  const ratingsMatch = /^\/cases\/(\d+)\/ratings$/.exec(path);
  if (ratingsMatch) {
    const caseId = parseId(ratingsMatch[1]);
    const caseItem = caseOrNull(mock, caseId!);
    if (!caseItem) {
      return notFound("The case does not exist.");
    }
    if (method === "GET") {
      const items = mock.ratings
        .filter((item) => item.case_id === caseId)
        .sort((a, b) => {
          if (a.created_at === b.created_at) {
            return b.id - a.id;
          }
          return a.created_at < b.created_at ? 1 : -1;
        });
      return json({ items });
    }
    if (method === "POST") {
      const body = await readJson(request);
      const score =
        body.score === undefined || body.score === null ? null : Number(body.score);
      const label =
        body.label === undefined || body.label === null || body.label === ""
          ? null
          : String(body.label).trim();
      const note =
        body.note === undefined || body.note === null || body.note === ""
          ? null
          : String(body.note).trim();
      const errors: { field: string; message: string }[] = [];
      if (score !== null && (Number.isNaN(score) || score < 0 || score > 1)) {
        errors.push({ field: "score", message: "The score must be between 0 and 1." });
      }
      if (label !== null && label.length > 40) {
        errors.push({ field: "label", message: "The label must have at most 40 characters." });
      }
      if (note !== null && note.length > 2000) {
        errors.push({ field: "note", message: "The note must have at most 2000 characters." });
      }
      if (score === null && label === null && note === null) {
        errors.push({
          field: "score",
          message: "Add a score, a label or a note.",
        });
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      const rating: Rating = {
        id: mock.nextIds.rating++,
        case_id: caseId!,
        rater: body.rater ? String(body.rater) : "local",
        score,
        label,
        note,
        created_at: new Date().toISOString(),
      };
      mock.ratings.push(rating);
      return json(rating, 201);
    }
  }
  const ratingMatch = /^\/ratings\/(\d+)$/.exec(path);
  if (method === "DELETE" && ratingMatch) {
    const ratingId = parseId(ratingMatch[1]);
    if (!mock.ratings.some((item) => item.id === ratingId)) {
      return notFound("The rating does not exist.");
    }
    mock.ratings = mock.ratings.filter((item) => item.id !== ratingId);
    return new Response(null, { status: 204 });
  }

  // Runs
  const runsMatch = /^\/projects\/(\d+)\/runs$/.exec(path);
  if (runsMatch) {
    const projectId = parseId(runsMatch[1]);
    const project = mock.projects.find((item) => item.id === projectId);
    if (!project) {
      return notFound("The project does not exist.");
    }
    if (method === "GET") {
      const items = mock.runs
        .filter((item) => item.project_id === projectId)
        .sort((a, b) =>
          a.created_at === b.created_at ? b.id - a.id : a.created_at < b.created_at ? 1 : -1,
        );
      return json({ items });
    }
    if (method === "POST") {
      if (!mock.vault.unlocked) {
        return vaultLocked();
      }
      const body = await readJson(request);
      const evaluatorId = Number(body.evaluator_id);
      const judgeKeyId = Number(body.judge_key_id);
      const judgeModel = String(body.judge_model ?? "").trim();
      const errors: { field: string; message: string }[] = [];
      const evaluator = mock.evaluators.find(
        (item) => item.id === evaluatorId && item.project_id === projectId,
      );
      if (!evaluator) {
        errors.push({ field: "evaluator_id", message: "Choose an evaluator from this project." });
      }
      const key = mock.keys.find((item) => item.id === judgeKeyId);
      if (!key) {
        errors.push({ field: "judge_key_id", message: "Choose a stored key." });
      }
      if (!judgeModel || judgeModel.length > 200) {
        errors.push({ field: "judge_model", message: "Choose a judge model." });
      }
      const temperature =
        body.temperature === undefined || body.temperature === null
          ? 0
          : Number(body.temperature);
      if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) {
        errors.push({ field: "temperature", message: "The temperature must be between 0 and 2." });
      }
      if (errors.length > 0) {
        return validation("The request has an invalid field.", errors);
      }
      if (
        mock.runs.some(
          (item) =>
            item.project_id === projectId &&
            (item.status === "pending" || item.status === "running"),
        )
      ) {
        return conflict("An active run exists for this project. Wait for it or cancel it first.");
      }
      const projectCases = mock.cases.filter((item) =>
        mock.datasets.some(
          (dataset) => dataset.project_id === projectId && dataset.id === item.dataset_id,
        ),
      );
      const rawCaseIds = Array.isArray(body.case_ids)
        ? body.case_ids.map((item) => Number(item))
        : null;
      const selectedCases = rawCaseIds
        ? projectCases.filter((item) => rawCaseIds.includes(item.id))
        : projectCases;
      if (rawCaseIds && selectedCases.length !== rawCaseIds.length) {
        return validation("The request has an invalid field.", [
          { field: "case_ids", message: "Choose cases from this project." },
        ]);
      }
      if (selectedCases.length === 0) {
        return validation("The project has no cases.", [
          { field: "case_ids", message: "Import cases before you start a run." },
        ]);
      }
      if (!project.system_prompt && !selectedCases.some((item) => item.system_prompt)) {
        return validation("The selected cases have no system prompt.", [
          {
            field: "case_ids",
            message: "Add a project system prompt or a case system prompt first.",
          },
        ]);
      }
      const now = new Date().toISOString();
      const runId = mock.nextIds.run++;
      const run: JudgeRun = {
        id: runId,
        project_id: projectId,
        evaluator_id: evaluatorId,
        judge_key_id: judgeKeyId,
        judge_provider: key!.provider,
        judge_model: judgeModel,
        status: "pending",
        temperature,
        total_items: selectedCases.length,
        completed_items: 0,
        failed_items: 0,
        created_at: now,
        started_at: null,
        finished_at: null,
        error: null,
      };
      mock.runs.push(run);
      selectedCases.forEach((caseItem) => {
        mock.judgments.push({
          id: mock.nextIds.judgment++,
          run_id: runId,
          case_id: caseItem.id,
          status: "pending",
          score: null,
          label: null,
          explanation: null,
          error: null,
          latency_ms: null,
          input_tokens: null,
          output_tokens: null,
          created_at: now,
          completed_at: null,
        });
      });
      return json(run, 201);
    }
  }
  const runMatch = /^\/runs\/(\d+)$/.exec(path);
  if (runMatch) {
    const runId = parseId(runMatch[1]);
    const run = mock.runs.find((item) => item.id === runId);
    if (!run) {
      return notFound("The run does not exist.");
    }
    if (method === "GET") {
      advanceRuns(mock);
      const detail: JudgeRunDetail = { ...run, stats: computeStats(mock, run.id) };
      return json(detail);
    }
    if (method === "DELETE") {
      if (run.status === "pending" || run.status === "running") {
        return conflict("An active run cannot be deleted. Cancel it first.");
      }
      mock.runs = mock.runs.filter((item) => item.id !== runId);
      mock.judgments = mock.judgments.filter((item) => item.run_id !== runId);
      return new Response(null, { status: 204 });
    }
  }
  const runCancelMatch = /^\/runs\/(\d+)\/cancel$/.exec(path);
  if (method === "POST" && runCancelMatch) {
    const runId = parseId(runCancelMatch[1]);
    const run = mock.runs.find((item) => item.id === runId);
    if (!run) {
      return notFound("The run does not exist.");
    }
    if (run.status !== "pending" && run.status !== "running") {
      return conflict("Only an active run can be cancelled.");
    }
    run.status = "cancelled";
    run.finished_at = new Date().toISOString();
    for (const item of mock.judgments) {
      if (item.run_id === runId && item.status === "pending") {
        item.status = "skipped";
      }
    }
    const detail: JudgeRunDetail = { ...run, stats: computeStats(mock, run.id) };
    return json(detail, 202);
  }
  const runResumeMatch = /^\/runs\/(\d+)\/resume$/.exec(path);
  if (method === "POST" && runResumeMatch) {
    if (!mock.vault.unlocked) {
      return vaultLocked();
    }
    const runId = parseId(runResumeMatch[1]);
    const run = mock.runs.find((item) => item.id === runId);
    if (!run) {
      return notFound("The run does not exist.");
    }
    if (run.status !== "interrupted") {
      return conflict("Only an interrupted run can be resumed.");
    }
    run.status = "running";
    run.finished_at = null;
    run.error = null;
    const detail: JudgeRunDetail = { ...run, stats: computeStats(mock, run.id) };
    return json(detail, 202);
  }
  const runJudgmentsMatch = /^\/runs\/(\d+)\/judgments$/.exec(path);
  if (method === "GET" && runJudgmentsMatch) {
    const runId = parseId(runJudgmentsMatch[1]);
    const run = mock.runs.find((item) => item.id === runId);
    if (!run) {
      return notFound("The run does not exist.");
    }
    let items = mock.judgments
      .filter((item) => item.run_id === runId)
      .map((item) => enrichJudgment(mock, item));
    const statusFilter = url.searchParams.get("status");
    if (statusFilter) {
      items = items.filter((item) => item.status === statusFilter);
    }
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    if (q) {
      items = items.filter(
        (item) =>
          item.case.question.toLowerCase().includes(q) ||
          item.case.ai_response.toLowerCase().includes(q) ||
          (item.explanation ?? "").toLowerCase().includes(q),
      );
    }
    const sort = url.searchParams.get("sort") ?? "row_index";
    const direction = sortDirection(url.searchParams.get("order"));
    items = [...items].sort((a, b) => {
      if (sort === "score") {
        const aScore = a.score ?? -1;
        const bScore = b.score ?? -1;
        return (aScore - bScore) * direction;
      }
      if (sort === "created_at") {
        return (a.created_at < b.created_at ? -1 : 1) * direction;
      }
      return (a.case.row_index - b.case.row_index) * direction;
    });
    return json(
      paginate(items, url.searchParams.get("page"), url.searchParams.get("limit")),
    );
  }
  const runExportMatch = /^\/runs\/(\d+)\/export$/.exec(path);
  if (method === "GET" && runExportMatch) {
    const runId = parseId(runExportMatch[1]);
    const run = mock.runs.find((item) => item.id === runId);
    if (!run) {
      return notFound("The run does not exist.");
    }
    const items = mock.judgments
      .filter((item) => item.run_id === runId)
      .map((item) => enrichJudgment(mock, item))
      .sort((a, b) => a.case.row_index - b.case.row_index);
    const header = [
      "row_index",
      "case_id",
      "question",
      "ai_response",
      "status",
      "score",
      "label",
      "explanation",
      "judge_model",
      "human_score",
      "human_label",
    ];
    const lines = [header.join(",")];
    for (const item of items) {
      lines.push(
        [
          item.case.row_index,
          item.case_id,
          item.case.question,
          item.case.ai_response,
          item.status,
          item.score ?? "",
          item.label ?? "",
          item.explanation ?? "",
          run.judge_model,
          item.human_score ?? "",
          item.human_label ?? "",
        ]
          .map(csvEscape)
          .join(","),
      );
    }
    return new Response(lines.join("\n"), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="run-${runId}-judgments.csv"`,
      },
    });
  }

  return notFound(`No mock route matches ${method} ${path}.`);
}

function validateRubric(
  levels: RubricLevel[],
  errors: { field?: string; message: string }[],
): void {
  if (levels.length < 2 || levels.length > 7) {
    errors.push({ field: "rubric", message: "Add 2 to 7 rubric levels." });
  }
  const labels = new Set<string>();
  const scores = new Set<number>();
  levels.forEach((level, index) => {
    const label = String(level.label ?? "").trim();
    const description = String(level.description ?? "").trim();
    const score = Number(level.score);
    if (label.length < 1 || label.length > 40) {
      errors.push({
        field: `rubric.levels.${index}.label`,
        message: "The label must have 1 to 40 characters.",
      });
    }
    if (labels.has(label)) {
      errors.push({
        field: `rubric.levels.${index}.label`,
        message: "Each label must be unique.",
      });
    }
    labels.add(label);
    if (description.length < 1 || description.length > 1000) {
      errors.push({
        field: `rubric.levels.${index}.description`,
        message: "The description must have 1 to 1000 characters.",
      });
    }
    if (Number.isNaN(score) || score < 0 || score > 1) {
      errors.push({
        field: `rubric.levels.${index}.score`,
        message: "The score must be between 0 and 1.",
      });
    }
    if (scores.has(score)) {
      errors.push({
        field: `rubric.levels.${index}.score`,
        message: "Each score must be unique.",
      });
    }
    scores.add(score);
  });
}
