# GraderKit backend

FastAPI, SQLAlchemy 2.1, SQLite and Alembic on Python 3.14.

## Commands

```bash
uv sync                 # create the virtual environment and install dependencies
uv run alembic upgrade head   # create or update the SQLite database
uv run uvicorn graderkit.main:app --reload --port 8000
uv run pytest           # run the tests
uv run ruff check       # lint
uv run ruff format --check
```

The health endpoint is at `http://localhost:8000/api/v1/health`.
API docs are at `http://localhost:8000/api/v1/docs`.

## Layout

The target layout is in `docs/plan.md` section 4. The current files are the
foundation: settings, the application factory, and the health route.

```
src/graderkit/
  main.py       application factory
  config.py     settings from GRADERKIT_* environment variables
  api/          routes and problem+json handlers
  services/     business rules and transactions
  models/       SQLAlchemy tables
  schemas/      Pydantic request and response models
  providers/    ModelProvider Protocol and adapters
  evaluators/   Evaluator Protocol and the instruction-alignment judge
  crypto/       AES-256-GCM vault code
  workers/      the background judge run executor
```

## Rules

- Routes call services. Services use SQLAlchemy. Adapters do network calls.
- Do not log or return a decrypted API key.
- Do not hold a database transaction during a provider HTTP call.
- Read `docs/erd.md` and `docs/openapi.yaml` before you add a table or a route.
