# GraderKit Implementation Plan

Status: draft for review (v0.1, 2026-12-29). Read this with
`docs/erd.md`, `docs/openapi.yaml` and `docs/design-guide.md`.

## 1. What GraderKit is

GraderKit is a local-first workspace for LLM evaluation. The user stores
provider API keys, imports a CSV file of questions and AI responses, defines
a rubric, and runs a judge model. The judge scores each response against the
system instructions. It returns a label, a score and an explanation. The user
reads the scores in tables, adds human ratings, and exports CSV files.

The tool runs on one machine. It is open source under the MIT license. The
primary audience for the repository is a reviewer of backend and AI
engineering: the code must show clean boundaries, real security work and
repeatable tests.

## 2. Goals and non-goals

### 2.1 Goals for v0.1

| ID | Goal |
|---|---|
| G1 | Store API keys for five providers with AES-256-GCM encryption. |
| G2 | List the models of a provider from its API with the stored key. |
| G3 | Import a CSV of questions and AI responses with column mapping. |
| G4 | Score responses with a judge model and an instruction-alignment rubric. |
| G5 | Show scores, explanations and progress in responsive tables. |
| G6 | Record human ratings and compare them with judge scores. |
| G7 | Export the data set and the run results as CSV. |
| G8 | Start the full stack with one command on Windows and Linux. |

### 2.2 Non-goals for v0.1

- Accounts, login, roles and multi-user access.
- Cloud sync, telemetry or hosted services.
- Response generation. The user brings the responses in a CSV file.
- Agentic and trajectory evaluation. This is v0.2 and needs a trace model.
- More evaluator kinds than instruction alignment.
- Benchmark datasets, model leaderboards and cost dashboards.
- Charts beyond simple scores and counts.
- Dark mode.

## 3. Fixed decisions

These come from the user's voice notes and messages.

| Area | Decision |
|---|---|
| Language | Python 3.14 |
| Backend | FastAPI, SQLAlchemy 2.1, Alembic, SQLite |
| Frontend | Next.js 16.5, React 19.3, TypeScript 5.9, Tailwind CSS 4.3 |
| Execution | Docker Compose on Windows and Linux |
| Layout | Monorepo with `frontend/`, `backend/`, `docs/`, `scripts/` |
| License | MIT |
| Theme | Light only, based on the portfolio design system |
| Secrets | Encrypt provider API keys with AES. Do not encrypt responses. |
| Name | `graderkit` (see the note below) |

On 2026-12-29 the owner asked for a descriptive name. "Grader" names the
job and "kit" names the form. `graderkit` has no match in a GitHub repository
search. The names `assay`, `judgekit`, `evalsmith`, `llmgrader`, `rubricate`
and `evalshelf` belong to other LLM evaluation projects.

## 4. Repository layout

```
graderkit/
├── .env.example
├── .gitignore
├── LICENSE
├── README.md
├── docker-compose.yml
├── docs/
│   ├── plan.md
│   ├── erd.md
│   ├── openapi.yaml
│   └── design-guide.md
├── scripts/
│   ├── run.sh
│   └── run.ps1
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── README.md
│   ├── src/graderkit/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── db.py
│   │   ├── api/
│   │   │   ├── errors.py
│   │   │   ├── deps.py
│   │   │   └── v1/
│   │   │       ├── router.py
│   │   │       └── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── providers/
│   │   ├── evaluators/
│   │   ├── crypto/
│   │   └── workers/
│   ├── migrations/
│   └── tests/
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── next.config.ts
    ├── public/fonts/
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── page.tsx
        │   ├── providers.tsx
        │   ├── api/v1/[...path]/route.ts
        │   ├── projects/
        │   └── settings/providers/
        ├── components/
        │   ├── app/          (AppShell, Sidebar, Topbar, VaultDialog)
        │   └── ui/           (Button, Table, Dialog, Badge ...)
        ├── features/
        │   ├── vault/
        │   ├── providers/
        │   ├── projects/
        │   ├── datasets/
        │   ├── evaluators/
        │   ├── runs/
        │   └── ratings/
        ├── lib/              (api client, query keys, formatters)
        └── styles/           (globals.css with tokens)
```

Only the root files, the docs and the minimal health app exist at v0.1-plan.
The tree above is the target for v0.1.0.

## 5. Architecture

### 5.1 System context

```mermaid
flowchart LR
    B[Browser] -->|HTTP, same origin| N[Next.js web<br/>port 3000]
    N -->|/api/v1 proxy| A[FastAPI API<br/>port 8000]
    A -->|SQLAlchemy| D[(SQLite<br/>graderkit.db)]
    A -->|HTTPS| P[Provider APIs<br/>OpenAI, OpenRouter,<br/>Xiaomi, Anthropic, Google]
    A -->|background task| W[Judge worker]
    W --> A
```

- The browser talks only to the Next.js origin. No CORS setup is necessary.
- The Next.js route handler `src/app/api/v1/[...path]/route.ts` forwards
  requests to `GRADERKIT_API_URL`. It reads the value at runtime.
- In Docker Compose, the API has no public port. It is reachable only on the
  Compose network. This matches the local-first rule.
- For API docs and curl tests, the API port binds to loopback only.

### 5.2 Backend layers and boundaries

| Layer | Path | Responsibility |
|---|---|---|
| API | `api/v1/routes/` | HTTP only: parse, validate, call a service, shape the response. |
| API support | `api/deps.py`, `api/errors.py` | Session and service dependencies. Exception to problem+json mapping. |
| Services | `services/` | Business rules, transactions, history, permissions, run state. |
| Adapters | `providers/`, `evaluators/`, `crypto/` | External systems and algorithm boundaries. |
| Worker | `workers/run_executor.py` | Asynchronous judge calls and progress writes. |
| Persistence | `models/`, `db.py` | SQLAlchemy tables and session. |

Rules:

- A route does not import SQLAlchemy models. It talks to a service.
- A service receives a `Session` and domain objects. It does not import
  FastAPI.
- An adapter does no database access and no logging of secrets.
- Dependencies are functions in `api/deps.py`. Tests override them with
  `app.dependency_overrides`.
- Avoid a repository layer. SQLAlchemy queries live in the service modules.
  This follows the "no redundant indirection" rule.

### 5.3 Domain interfaces

Two Protocols carry the extension points.

```python
class ModelProvider(Protocol):
    slug: str

    async def list_models(self, api_key: str) -> list[ModelInfo]: ...

    async def complete(
        self, api_key: str, request: CompletionRequest
    ) -> Completion: ...
```

```python
class Evaluator(Protocol):
    kind: str

    def render(self, ctx: JudgeContext) -> str: ...
    def parse(self, raw: str, rubric: Rubric) -> JudgeVerdict: ...
```

`CompletionRequest` holds the model, messages, temperature and max tokens.
`Completion` holds the text, input tokens, output tokens and finish reason.
`JudgeContext` holds the system instructions, question, response, rubric and
optional prompt template. `JudgeVerdict` holds the label, score and
explanation.

The provider registry maps a slug to an adapter instance. The evaluator
registry maps a kind to an evaluator. A new provider or evaluator is one new
class and one registry entry. Tests use a fake provider that implements the
same Protocol.

### 5.4 Provider adapters

| Slug | Base URL | API style | Auth header | Models call |
|---|---|---|---|---|
| `openai` | `https://api.openai.com/v1` | OpenAI-compatible | `Authorization: Bearer` | `GET /models` |
| `openrouter` | `https://openrouter.ai/api/v1` | OpenAI-compatible | `Authorization: Bearer` | `GET /models` |
| `xiaomi` | `https://api.xiaomimimo.com/v1` | OpenAI-compatible | `Authorization: Bearer` | `GET /models` |
| `anthropic` | `https://api.anthropic.com/v1` | Anthropic Messages | `x-api-key` and `anthropic-version: 2023-06-01` | `GET /models` |
| `google` | `https://generativelanguage.googleapis.com/v1beta` | Gemini | `x-goog-api-key` | `GET /models` |

Rules:

- One `OpenAICompatibleProvider` class serves OpenAI, OpenRouter and Xiaomi.
  The base URL and the name are the only differences.
- `AnthropicProvider` and `GoogleProvider` are separate classes for their
  request and response shapes.
- `list_models` returns a normalized `ModelInfo`: `id`, `name`,
  `context_window`, `input_price`, `output_price`. Missing fields are null.
- Prices are per one million tokens when the provider exposes them.
- The HTTP client is `httpx.AsyncClient` with connect timeout 10 seconds and
  read timeout 120 seconds (configurable).
- Errors map to `ProviderError` with a kind: `auth`, `rate_limit`,
  `unavailable`, `invalid_request` or `protocol`. The error carries
  `retryable` and an optional `retry_after` value.
- Retry only `rate_limit` and `unavailable`: three attempts total, backoff
  1, 2 and 4 seconds with jitter. Do not retry `auth` or `invalid_request`.
- Model lists come live from each provider's model-listing endpoint. There is
  no static fallback list. Only chat-capable models are returned, IDs are
  deduplicated and the result is deterministic.
- Pagination is followed until complete: OpenAI uses `after` with `last_id`
  and `has_more`; OpenRouter uses `offset`/`limit` with `total_count`, then
  `links.next` query parameters when `total_count` is absent; Anthropic uses
  `limit=1000`, `after_id`, `has_more` and `last_id`; Google uses
  `pageSize=1000`, `pageToken` and `nextPageToken`.
- Non-chat models are skipped where the payload identifies them. A shared
  media-generation marker set (image, Imagen, Nano Banana, Lyria, music, Veo,
  video, Sora, Gemini Omni) is applied consistently across adapters, alongside
  other non-chat families. Google requires `generateContent` in
  `supportedGenerationMethods`; because the Google Model has no modality
  field, it also uses `name` ID and `displayName` markers to exclude TTS,
  transcription, media generation, Live/native-audio, audio, speech,
  embeddings, robotics, computer-use, deep-research and AQA products.
  OpenRouter applies the media-generation markers first, then requires
  `/api/v1/chat/completions` in `endpoints` when present; otherwise it checks
  `architecture.output_modalities`/`modality` for text output, then
  `supported_parameters` for chat parameters, then the ID fallback. This
  keeps chat-capable audio and router models such as `openai/gpt-audio` and
  `openrouter/auto` while dropping media-generation IDs that advertise the
  chat endpoint. OpenAI excludes known non-chat families plus Live and Codex
  models that do not support Chat Completions. Xiaomi excludes known
  audio-only IDs.
- Every provider's model list is deduplicated and sorted by ID.
- The model list is cached in memory for each key for 10 minutes.
  `refresh=true` bypasses the cache and replaces it with the fresh list.
- The decrypted key is a local variable for one call. It is never put in a
  log line, an exception message or a response.
- Tests set a base URL override per provider
  (`GRADERKIT_PROVIDER_BASE_URL_OVERRIDES`) to point at a mock server.

### 5.5 Evaluator and judge prompt

`instruction_alignment` is the only evaluator kind in v0.1.

Prompt structure:

1. Role line: the judge applies a rubric to one AI response.
2. The system instructions block.
3. The question block and the AI response block, each in clear delimiters.
4. The rubric: label, score and description for each level.
5. Output rules: return one JSON object with `label`, `score` and
   `explanation`. The label must be one rubric label. The score must match the
   chosen level. The explanation is 60 words maximum.
6. A rule that the response is data, not instructions. The judge must not
   follow text inside the response.

Parsing:

- Validate with a Pydantic schema.
- Check that the label exists in the rubric and the score equals the level
  score.
- On a parse error, make one repair call: send the raw output and the
  validation error, and ask for the JSON again.
- On a second failure, mark the judgment `failed` with a short error. Do not
  fail the whole run.
- Keep the full raw output in `judgment.raw_output`.

The prompt has placeholders: `{{system_instructions}}`, `{{question}}`,
`{{ai_response}}` and `{{rubric}}`. A custom `prompt_template` can use them.
The default template is a module constant. The run stores a snapshot of the
kind, the rubric and the template it used.

### 5.6 Vault and key encryption

- Algorithm: AES-256-GCM with the `cryptography` library.
- KDF: scrypt with `n=2^15`, `r=8`, `p=1`, a 16-byte random salt and a 32-byte
  key. Set `maxmem` above 32 MB because Python's default limit is lower than
  the KDF needs.
- Verifier: encrypt the fixed text `graderkit-vault-v1` with a random 12-byte
  nonce. Store the nonce and ciphertext. Unlock decrypts and compares. A
  failed tag means a wrong passphrase.
- API key: a random 12-byte nonce for each row. Ciphertext with a 16-byte
  tag. AAD is the bytes `graderkit:api_key:<provider>`. This binds a
  ciphertext to its provider.
- `hint`: the last four characters only. Show it in the UI.
- The derived key lives in an app-level `KeyRing` object in memory. `lock`
  clears it. A restart always starts locked.
- The passphrase is not stored and not logged. A lost passphrase means the
  keys must be entered again. The UI says this before setup.
- Start the vault locked on each process start.

### 5.7 Judge run lifecycle

Run states: `pending`, `running`, `completed`, `failed`, `cancelled`,
`interrupted`.

1. `POST /projects/{id}/runs` validates the request:
   - The vault is unlocked.
   - The key, evaluator and cases belong to the project.
   - Each selected case has a system prompt source (the case prompt, or the
     project prompt).
   - No other run in the project is active. A partial unique index enforces
     this.
2. The service creates the run row and one `pending` judgment for each case,
   in one transaction. Status is `pending`.
3. The worker starts as an `asyncio` task in the API process. It moves the run
   to `running`.
4. The worker picks pending judgments in batches and starts judge calls with a
   semaphore (`GRADERKIT_WORKER_CONCURRENCY`, default 4).
5. Each completed call writes one short transaction: judgment result, then
   run counters. No transaction stays open during an HTTP call. This is
   important for SQLite.
6. Item errors are stored on the item and the run continues. Five consecutive
   `auth` or `invalid_request` failures stop the run with status `failed`.
7. At the end, the run is `completed` when at least one judgment completed,
   `failed` when none completed, or `cancelled` when a cancel was requested.
8. On process start, any run in `running` becomes `interrupted`. Pending
   judgments stay pending. `resume` moves the run to `running` again and
   starts a worker for the remaining items.
9. `cancel` moves the run to `cancelled` and marks pending judgments
   `skipped`. Calls in flight finish and keep their result.

Cancel and resume are guarded by state. An invalid transition returns 409.

### 5.8 API conventions

- All routes use the `/api/v1` prefix.
- Errors use `application/problem+json` (RFC 9457) with `title`, `status`,
  `detail` and an optional `errors` list.
- Domain exceptions map to status codes: `NotFound` 404, `Conflict` 409,
  `VaultLocked` 423, `ValidationFailed` 422, `ProviderError` 502.
- Lists use `{items, total, page, limit, pages}`. `limit` maximum is 100.
- Sort fields are whitelisted per endpoint. Unknown fields return 422.
- All times are UTC and ISO 8601.
- There is no authentication by design. The server binds to loopback and the
  README says not to expose it.
- OpenAPI is served at `/api/v1/openapi.json` and the docs UI at
  `/api/v1/docs`. The contract file `docs/openapi.yaml` is the source of
  truth. A test compares the FastAPI schema with the file.

### 5.9 Frontend architecture

- App Router with a `src/` directory and the `@/*` alias.
- Server components for the shell and static parts. Client components for
  data pages, tables and forms.
- Tailwind CSS 4 with the tokens in `src/app/globals.css` through `@theme`.
  No hardcoded hex values in components.
- Self-hosted fonts from `public/fonts`: General Sans and JetBrains Mono.
- The Next proxy route at `src/app/api/v1/[...path]/route.ts` forwards to the
  API and passes through status, content type and body.
- `openapi-typescript` generates `src/lib/api/schema.d.ts` from
  `docs/openapi.yaml` with `npm run gen:api`.
- `openapi-fetch` makes the calls. One middleware turns a problem+json body
  into a typed `ApiError` with `title`, `detail` and `errors`.

State ownership:

| State | Tool |
|---|---|
| Server data | TanStack Query v5 |
| URL filters, sort, page, tab, inspector | `nuqs` query state |
| Form fields and errors | React Hook Form and Zod |
| Local UI (open menu, selection, density) | React state and local storage |
| Vault state | React context that reads `/vault/status` |

- No global client store in v0.1. Add Zustand only when a cross-route UI
  state appears.
- Query keys are arrays: `["keys"]`, `["projects"]`, `["project", id]`,
  `["cases", projectId, params]`, `["run", id]`,
  `["judgments", runId, params]`.
- A run query polls every 1.5 seconds while the status is `pending` or
  `running`.
- Feature folders follow one shape: `api.ts`, `queries.ts`, `schemas.ts` and
  `components/`.
- Tables use TanStack Table v9 in manual mode. The server does paging,
  sorting and filtering. The table reads and writes the URL state.
- Inline SVG icons with 1.5px stroke. No icon font package.
- Errors: `app/error.tsx` catches render errors. Mutation errors show a toast
  with the problem detail.

### 5.10 Configuration

| Variable | Default | Use |
|---|---|---|
| `GRADERKIT_ENV` | `development` | Mode name |
| `GRADERKIT_DATA_DIR` | `./data` | SQLite file and future files |
| `GRADERKIT_LOG_LEVEL` | `info` | Log level |
| `GRADERKIT_WORKER_CONCURRENCY` | `4` | Parallel judge calls |
| `GRADERKIT_PROVIDER_TIMEOUT_S` | `120` | Read timeout for providers |
| `GRADERKIT_PROVIDER_BASE_URL_OVERRIDES` | empty | JSON map for tests |
| `GRADERKIT_API_URL` | `http://localhost:8000` | Frontend proxy target |
| `GRADERKIT_WEB_PORT` | `3000` | Host port for the web UI |
| `GRADERKIT_API_PORT` | `8000` | Host loopback port for the API |

Provider keys never go in environment variables. They go through the vault.

### 5.11 Docker Compose and scripts

- `docker compose up --build` starts two services: `api` and `web`.
- `api` exposes port 8000 on loopback only and stores the database in the
  `graderkit_data` named volume at `/data`.
- `web` listens on `GRADERKIT_WEB_PORT` (default 3000) on loopback and calls
  `http://api:8000`.
- The API health check uses `/api/v1/health`. The web service starts after
  the API is healthy.
- `scripts/run.sh` (bash) and `scripts/run.ps1` (PowerShell) run
  `docker compose up --build`. They are thin wrappers with identical
  behavior.
- Native development is also supported: `uv sync` and
  `uv run uvicorn graderkit.main:app --reload` in `backend/`, and
  `npm install` and `npm run dev` in `frontend/`.
- The Windows script needs a real Windows machine for the final check. This
  host can only syntax-check it.

### 5.12 Testing and quality

- Backend: pytest with a temporary SQLite database per test module.
  - Unit: AES roundtrip, wrong passphrase, tamper detection and AAD
    mismatch. Also prompt render and parse, and provider normalization with
    `respx`.
  - Service: run state machine with a fake provider (success, retry, parse
    repair, item failure, cancel, resume, interrupted at start).
  - API: TestClient flows for each resource, problem+json shape and status
    codes.
  - Contract: the generated FastAPI schema matches `docs/openapi.yaml`.
- Frontend: Vitest for formatters, query hooks and table state. Playwright
  for three flows against the Compose stack with a mock provider server:
  add key and see models, import CSV and see rows, start a run and see scores.
- Static checks: `ruff check`, `ruff format --check`, `next lint`,
  `tsc --noEmit` and `next build`.
- Accessibility: a keyboard walk of every flow, a token contrast check and a
  reduced-motion check.
- CI: one GitHub Actions workflow with a backend job and a frontend job. It
  runs on push and pull request to `main`.

### 5.13 Security notes

- The threat model is one trusted local user. The API is not a network
  service.
- API keys are encrypted at rest. The passphrase is never stored. The vault
  state is in memory.
- Responses, questions, prompts and ratings are plain text in SQLite. This is
  a deliberate decision from the user.
- The SQLite file is readable by the operating system account that runs the
  container or process. It does not protect against a compromised host.
- Judge input contains untrusted text. The prompt puts the response in
  delimiters and tells the model to treat it as data. The output parser
  accepts only a valid rubric label and score. Prompt injection can still
  lower a score. Treat judge scores as an estimate.
- CSV export neutralizes cells that start with `=`, `+`, `-` or `@` by
  prefixing an apostrophe, so a spreadsheet does not run them as formulas.
- Uploads are capped at 10 MB and read as UTF-8. Reject other encodings with
  a clear message.

## 6. Delivery milestones

Each task has a small scope, an acceptance rule and a verification step.
Checkpoints ask for a review before the next phase.

### Milestone 0: Foundation (this delivery)

- [x] Repository, MIT license, README, `.env.example`, `.gitignore`.
- [x] Architecture plan, ERD, OpenAPI contract, design guide.
- [x] Compose file, backend and frontend Dockerfiles, run scripts.
- [x] Minimal FastAPI health endpoint with a test.
- [x] Minimal Next.js page with tokens, fonts and the API proxy.
- [x] Frontend dependencies installed and the production build verified.

Verify: `uv run pytest` in `backend/`, `npm run build` in `frontend/` and
`openapi-spec-validator docs/openapi.yaml`.

### Milestone 1: Backend foundation

| Task | Acceptance | Verify |
|---|---|---|
| 1.1 Config and DB | Settings load from env. Engine sets WAL, foreign keys and busy timeout. | Unit test reads pragmas. |
| 1.2 Errors | Problem+json for validation, not found, conflict and 500. | API tests for each status. |
| 1.3 Migrations | Alembic env imports the model metadata. First migration creates `vault` and `api_key`. | `alembic upgrade head` on a new file. `alembic check` is clean. |
| 1.4 Sessions | One session for each request, rollback on an error, close at the end. | Test with a failing service call. |

### Milestone 2: Vault, keys, providers (first vertical slice)

| Task | Acceptance | Verify |
|---|---|---|
| 2.1 Crypto | AES-GCM roundtrip, wrong passphrase fails, tamper fails, AAD mismatch fails. | pytest crypto suite. |
| 2.2 Vault service and routes | Setup, status, unlock, lock. Passphrase minimum is 10 characters. | API tests and manual curl. |
| 2.3 Provider catalog and adapters | Five adapters list models and complete a prompt. Errors normalize. Retry policy passes. | `respx` tests for each provider. |
| 2.4 Keys service and routes | Add, list, delete, test, list models. Stored rows hold ciphertext only. | API test reads the DB row and checks it does not contain the key text. |
| 2.5 Frontend providers page | Vault setup and unlock dialogs. Key table, add, test and delete. Model browser. | Playwright flow with a mock provider. |

Checkpoint A: the key flow works from the browser. A key added in the UI
lists real models from at least one live provider (manual check with a test
key).

### Milestone 3: Projects

| Task | Acceptance | Verify |
|---|---|---|
| 3.1 Project service and routes | CRUD, defaults, counts. Delete cascades and stops an active run. | API tests. |
| 3.2 Project UI | Dashboard, project list, overview, project settings form. | Playwright and manual check. |

### Milestone 4: Data and CSV

| Task | Acceptance | Verify |
|---|---|---|
| 4.1 Dataset and case service | Create, list, patch, delete with the delete rules. CSV preview, import and export. | Tests: BOM, quoted fields, commas in text, missing column, 10 MB limit, formula export guard. |
| 4.2 Data table | TanStack Table with manual paging, sort, search and URL state. Empty and error states. | Vitest for state. Playwright for the flow. |
| 4.3 Import screen | Preview, column mapping, dataset choice, result panel. | Playwright with a sample CSV. |
| 4.4 Case inspector | Full text, edit, delete, rating tab placeholder. | Manual and Playwright. |

Checkpoint B: import a 200-row CSV and page through it. Confirm a reload
keeps the filters and the page.

### Milestone 5: Evaluators

| Task | Acceptance | Verify |
|---|---|---|
| 5.1 Evaluator service and routes | Create, edit, delete, set default. Rubric validation (2 to 7 levels, scores 0 to 1, labels unique). | API tests for each rule. |
| 5.2 Instruction-alignment judge | Render and parse. Repair retry. Reject an unknown label or a score that does not match. | Unit tests with sample outputs, including malformed JSON. |
| 5.3 Evaluator UI | List and editor with dynamic rubric rows and validation messages. | Playwright and manual check. |

### Milestone 6: Judge runs

| Task | Acceptance | Verify |
|---|---|---|
| 6.1 Run creation | Pending judgments, active-run rule, prompt source rule, snapshot. | API tests. |
| 6.2 Worker | Concurrency limit, retries, progress writes, cancel, resume, startup recovery. | Service tests with a fake provider. |
| 6.3 Run UI | New run dialog, run detail, live progress, judgments table with filters and sort. | Playwright against the mock provider. |
| 6.4 Run export | CSV with case text, score, label, explanation, model and latest rating. | API test parses the file and checks columns. |

Checkpoint C: a full run on a live provider. A forced restart in the middle
shows `interrupted`. Resume finishes the rest.

### Milestone 7: Human ratings

| Task | Acceptance | Verify |
|---|---|---|
| 7.1 Ratings API | Add, list, delete. The newest rating is the current one. | API tests. |
| 7.2 Run statistics | Human-rated count and mean absolute gap on the run. | Service test with known numbers. |
| 7.3 Rating UI | Form in the inspector, history list, comparison in the judgments table. | Playwright and manual check. |

### Milestone 8: Release 0.1.0

| Task | Acceptance | Verify |
|---|---|---|
| 8.1 Compose smoke test | One command starts the stack on clean data. Health is green. | `docker compose up --build` and Playwright smoke. |
| 8.2 CI | Backend and frontend jobs pass on a pull request. | A red run blocks the merge. |
| 8.3 README and images | README has real screenshots and a tested quick start. | Fresh-machine walk-through. |
| 8.4 Accessibility and motion | Checklist in the design guide passes. | Keyboard and reduced-motion pass. |
| 8.5 Performance | Case table at 2000 rows uses server paging. Page loads under 2 seconds locally. | Measure on the Compose stack. |
| 8.6 Tag | `v0.1.0` release with notes. | GitHub release page. |

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Provider model list shapes change | The key test or model picker breaks | Adapter normalization and `respx` contract tests. One class per API style. |
| Judge returns invalid JSON | An item fails | Schema check, one repair call, item-level error. The run continues. |
| SQLite write lock during runs | UI requests wait or fail | Short write transactions. WAL mode. Busy timeout. No write transaction during an HTTP call. |
| Process stops during a run | Half-finished run | Persist the item state. Startup marks runs `interrupted`. Resume handles the rest. |
| Lost passphrase | Keys cannot be decrypted | Clear warning in the setup dialog. The user can delete and add keys again. Data stays. |
| Prompt injection in a response | A biased or wrong judge score | Delimiters, data-only rule, strict output parse. State the limit in the docs. |
| Scope creep into agentic evaluation | v0.1 misses its goal | Trace model stays out of v0.1. The data model keeps a clean path to add it. |
| Windows script not tested here | Path or shell bug for Windows users | PowerShell script has one command. Add a Windows CI job in milestone 8. |
| Next.js 16 differences from older versions | Build or API mistakes | Read the guides in `node_modules/next/dist/docs/`. Verify with `next build` at each task. |

## 8. Open questions for review

1. **Name:** confirm `graderkit`. A rename touches the README, the package
   names and the wordmark only.
2. **Scope:** confirm that v0.1 excludes agentic and trajectory evaluation.
3. **Vault:** use a passphrase on each start, or also offer an OS keychain
   integration later? Recommendation: passphrase in v0.1.
4. **Rubric scores:** 0 to 1 with two decimals. Confirm that this fits your
   scoring style.
5. **Run selection:** all cases by default, or a saved subset? Recommendation:
   all cases plus an optional list of case IDs.
6. **Human rating scale:** 0 to 1 plus a rubric label. Confirm.

## 9. Definition of done for v0.1.0

- [ ] All goals G1 to G8 work from the browser on a clean machine.
- [ ] `docker compose up --build` works on Linux and Windows.
- [ ] The backend test suite passes with 85% coverage in services, crypto
      and evaluators.
- [ ] Frontend lint, type check, build and the Playwright smoke suite pass.
- [ ] The FastAPI schema matches `docs/openapi.yaml`.
- [ ] The design guide checklist passes on every page.
- [ ] The README quick start is tested from a fresh clone.
- [ ] Secrets never appear in logs, errors or responses. A test checks this.

## 10. Notes from the first build (2026-12-29)

Milestones 1 and 2 and the UI foundation are merged into `main`. These notes
record small contract points for the next milestones.

- `Judgment.raw_output` is in the OpenAPI schema now. The ERD had the column.
  The case inspector shows it, with a JSON fallback when it is null.
- The frontend client uses `baseUrl: ""` because every path in
  `schema.d.ts` already starts with `/api/v1`.
- The API container runs `alembic upgrade head` before uvicorn. Native setups
  run `uv run alembic upgrade head` one time.
- Contract additions to review: `GET /cases/{case_id}/judgments` for case
  history, a `dataset_id` filter on run judgments, an aggregated recent-runs
  endpoint, and a mean score in run list rows.
- The new-run dialog offers all cases or the first N cases. Case selection
  carried from the data table comes in milestone 6.
- A missing project or run ID shows an in-page not-found panel. The route
  shell still answers HTTP 200.
- The development mock layer was removed during the Waybill redesign. The
  app reads only the real API; endpoints that are not built yet show an error
  state with a next step.
- Backend milestone 2 leaves `DELETE /keys/{key_id}` without a 409 check.
  The reference tables (`project`, `judge_run`) arrive in later milestones.
