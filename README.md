# GraderKit

**Open-source, local-first LLM evaluation.** GraderKit grades AI responses
against your system instructions with a judge model and a rubric. Use it as a
local LLM-as-a-judge workspace. Store a provider API key, import questions
and AI responses from a CSV file, and review scores, labels and explanations
in tables. It runs with FastAPI, SQLite and Next.js, records human ratings
for calibration, and exports CSV.

[![License: MIT](https://img.shields.io/badge/license-MIT-111111)](LICENSE)
[![Python 3.14](https://img.shields.io/badge/python-3.14-111111)](backend/pyproject.toml)
[![Next.js 16](https://img.shields.io/badge/next.js-16.5-111111)](frontend/package.json)

> **Status:** v0.1.0 is in progress. `main` has the backend foundation, the
> AES vault, provider keys, model lists and the Next.js UI screens.
> Milestones 3 to 8 remain. See `docs/plan.md`.

## What it does

- Keeps provider API keys for OpenAI, OpenRouter, Xiaomi MiMo, Anthropic and
  Google with AES-256-GCM encryption. Responses and cases stay in plain text.
- Lists the models of a provider from a stored key.
- Imports a CSV file of questions and AI responses with column mapping.
- Scores each response with a judge model and an instruction-alignment
  rubric: a label, a score from 0 to 1, and an explanation.
- Shows runs, progress and scores in server-paged tables.
- Records human ratings and compares them with judge scores.
- Exports datasets and run results as CSV.
- Runs on one machine with one command on Windows and Linux.

## Quick start

You need Docker Engine or Docker Desktop with the Compose plugin (Compose v2).
Start Docker before you run the script. The first run builds both images, so
it can take a few minutes.

Linux:

```bash
git clone https://github.com/awun8191/graderkit.git
cd graderkit
./scripts/run.sh
```

Windows PowerShell:

```powershell
git clone https://github.com/awun8191/graderkit.git
cd graderkit
.\scripts\run.ps1
```

If PowerShell blocks the local script with an execution policy error, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1
```

Open <http://localhost:3000>. The API docs are at
<http://localhost:8000/api/v1/docs>. Both ports bind to loopback only.

The data lives in the `graderkit_data` Docker volume. Stop with `Ctrl+C`.

## Documents

| Document | Contents |
|---|---|
| [`docs/plan.md`](docs/plan.md) | Scope, architecture, interfaces, milestones and risks |
| [`docs/erd.md`](docs/erd.md) | Entities, columns, indexes, delete rules and invariants |
| [`docs/openapi.yaml`](docs/openapi.yaml) | OpenAPI 3.1 contract for every endpoint |
| [`docs/design-guide.md`](docs/design-guide.md) | Tokens, type, components, pages, motion and accessibility |

## Repository layout

```
graderkit/
├── backend/      FastAPI, SQLAlchemy, Alembic, SQLite (Python 3.14)
├── frontend/     Next.js 16, React 19, Tailwind CSS 4 (TypeScript)
├── docs/         Plan, ERD, OpenAPI contract, design guide
├── scripts/      run.sh and run.ps1 (Docker Compose)
├── docker-compose.yml
├── .env.example
└── LICENSE       MIT
```

## Stack

| Part | Technology |
|---|---|
| API | FastAPI 0.170, Uvicorn 0.58, SQLAlchemy 2.1, Alembic 1.20 |
| Store | SQLite with WAL mode |
| Web | Next.js 16.5, React 19.3, TypeScript 5.9, Tailwind CSS 4.3 |
| Data fetching | TanStack Query 5, TanStack Table 9, nuqs 2 |
| Forms | React Hook Form 7, Zod 4 |
| Secrets | AES-256-GCM with a passphrase-derived key |
| Run | Docker Compose on Windows and Linux |

## Roadmap

| Milestone | Contents |
|---|---|
| 0 | Foundation: docs, scaffold, Compose, health check (done) |
| 1 | Backend foundation: settings, database, errors, migrations (done) |
| 2 | Vault, provider keys and model lists (done) |
| 3 | Projects (in progress) |
| 4 | Datasets, CSV import and case table (in progress) |
| 5 | Evaluators and the instruction-alignment judge |
| 6 | Judge runs, worker, progress and export |
| 7 | Human ratings and calibration statistics |
| 8 | Hardening, CI, screenshots and version 0.1.0 |

The detailed task list and acceptance rules are in `docs/plan.md` section 6.

## Security and privacy

- GraderKit is for one local user. It has no login. Do not expose the ports
  to a network.
- API keys are encrypted at rest. The vault starts locked and the derived key
  lives in memory only. A lost passphrase means you must add the keys again.
- Responses, questions, prompts, scores and ratings are not encrypted. The
  user chose this.
- The README and the API never return a stored key value. The UI shows the
  last four characters only.
- See `docs/plan.md` section 5.13 for the threat model.

## Development

Backend (Python 3.14 and uv):

```bash
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn graderkit.main:app --reload --port 8000
```

Backend checks:

```bash
cd backend
uv run pytest
uv run ruff check
```

Frontend (Node 24), in a second terminal:

```bash
cd frontend
npm ci
npm run dev
npm run typecheck
npm run lint
npm run build
```

Run the backend and the frontend natively in two terminals, or use Docker
Compose for the full stack. The migration step creates the SQLite database and
is needed once before the first backend start. For native development, the
frontend proxy calls `http://localhost:8000` by default. Set `GRADERKIT_API_URL`
to change it.

Copy `.env.example` to `.env` at the repository root to change Docker Compose
ports or the API log level. Native runs read environment variables from the
shell; the backend also reads `backend/.env`, and the frontend reads
`frontend/.env.local`. Do not put provider keys in any `.env` file.

## License

MIT. See [`LICENSE`](LICENSE).

The fonts in `frontend/public/fonts` keep their own licenses. See
[`frontend/public/fonts/README.md`](frontend/public/fonts/README.md).
