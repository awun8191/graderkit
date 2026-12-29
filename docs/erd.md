# EvalShelf Entity Relationship Diagram (ERD)

Status: draft for review (v0.1). This document is the input for the SQLAlchemy
models and the Alembic migrations. It agrees with `docs/openapi.yaml`.

## Diagram

```mermaid
erDiagram
    API_KEY ||--o{ PROJECT : "default judge key"
    API_KEY ||--o{ JUDGE_RUN : "judge key"
    PROJECT ||--o{ EVALUATOR : "owns"
    PROJECT |o--o{ EVALUATOR : "default evaluator"
    PROJECT ||--o{ DATASET : "owns"
    PROJECT ||--o{ JUDGE_RUN : "owns"
    DATASET ||--o{ TEST_CASE : "holds"
    TEST_CASE ||--o{ HUMAN_RATING : "has"
    EVALUATOR ||--o{ JUDGE_RUN : "defines"
    JUDGE_RUN ||--o{ JUDGMENT : "produces"
    TEST_CASE ||--o{ JUDGMENT : "scored in"

    VAULT {
        integer id PK "always 1"
        blob kdf_salt "16 bytes"
        json kdf_params "scrypt n, r, p"
        blob verifier_nonce "12 bytes"
        blob verifier_ciphertext "AES-GCM check value"
        datetime created_at
        datetime updated_at
    }

    API_KEY {
        integer id PK
        text provider "provider slug"
        text label
        text hint "last four characters"
        blob ciphertext "AES-256-GCM"
        blob nonce "12 bytes"
        datetime created_at
        datetime last_tested_at "nullable"
        boolean last_test_ok "nullable"
        text last_error "nullable"
    }

    PROJECT {
        integer id PK
        text name
        text description "nullable"
        text system_prompt "nullable"
        integer judge_key_id FK "nullable"
        text judge_model "nullable"
        integer default_evaluator_id FK "nullable"
        datetime created_at
        datetime updated_at
    }

    EVALUATOR {
        integer id PK
        integer project_id FK
        text name
        text kind "instruction_alignment"
        json rubric
        text prompt_template "nullable"
        datetime created_at
        datetime updated_at
    }

    DATASET {
        integer id PK
        integer project_id FK
        text name
        text source_filename "nullable"
        datetime created_at
    }

    TEST_CASE {
        integer id PK
        integer dataset_id FK
        text external_id "nullable"
        integer row_index
        text question
        text ai_response
        text system_prompt "nullable"
        text expected_output "nullable"
        json metadata
        datetime created_at
        datetime updated_at
    }

    HUMAN_RATING {
        integer id PK
        integer case_id FK
        text rater "local by default"
        real score "nullable, 0 to 1"
        text label "nullable"
        text note "nullable"
        datetime created_at
    }

    JUDGE_RUN {
        integer id PK
        integer project_id FK
        integer evaluator_id FK
        integer judge_key_id FK
        text judge_provider
        text judge_model
        real temperature
        text status "run status"
        json prompt_snapshot "evaluator at run start"
        integer total_items
        integer completed_items
        integer failed_items
        datetime created_at
        datetime started_at "nullable"
        datetime finished_at "nullable"
        text error "nullable"
    }

    JUDGMENT {
        integer id PK
        integer run_id FK
        integer case_id FK
        text status "judgment status"
        real score "nullable, 0 to 1"
        text label "nullable"
        text explanation "nullable"
        text raw_output "nullable"
        text error "nullable"
        integer latency_ms "nullable"
        integer input_tokens "nullable"
        integer output_tokens "nullable"
        datetime created_at
        datetime completed_at "nullable"
    }
```

The vault has no foreign key. It is one row that protects all API keys.

## Entity notes

### vault

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. The value is always 1. |
| kdf_salt | BLOB | 16 random bytes. The KDF salt. |
| kdf_params | JSON | scrypt parameters: `n`, `r`, `p`. |
| verifier_nonce | BLOB | 12 random bytes. |
| verifier_ciphertext | BLOB | AES-GCM output of a known check text. |
| created_at | DATETIME | UTC. |
| updated_at | DATETIME | UTC. |

The vault stores no key and no passphrase. EvalShelf derives the key from the
passphrase at unlock time. It keeps the key in memory only.

### api_key

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| provider | TEXT | One of `openrouter`, `xiaomi`, `google`, `anthropic`, `openai`. |
| label | TEXT | Display name. 1 to 60 characters. |
| hint | TEXT | The last four characters. For display only. |
| ciphertext | BLOB | AES-256-GCM ciphertext. The AAD is `evalshelf:api_key:<provider>`. |
| nonce | BLOB | 12 random bytes for this row. |
| created_at | DATETIME | UTC. |
| last_tested_at | DATETIME | Nullable. Last key test time. |
| last_test_ok | BOOLEAN | Nullable. Last key test result. |
| last_error | TEXT | Nullable. Last test error, short. |

A label is not unique. A user can store two keys for the same provider.

### project

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| name | TEXT | 1 to 80 characters. |
| description | TEXT | Nullable. 500 characters maximum. |
| system_prompt | TEXT | Nullable. Default system instructions for the judge. |
| judge_key_id | INTEGER | Nullable FK to `api_key.id`. Default judge key. |
| judge_model | TEXT | Nullable. Default judge model ID. |
| default_evaluator_id | INTEGER | Nullable FK to `evaluator.id`. |
| created_at | DATETIME | UTC. |
| updated_at | DATETIME | UTC. |

### evaluator

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| project_id | INTEGER | FK to `project.id`, ON DELETE CASCADE. |
| name | TEXT | Unique in the project. 1 to 80 characters. |
| kind | TEXT | `instruction_alignment` in v0.1. |
| rubric | JSON | A list of levels. Each level has `label`, `score` and `description`. |
| prompt_template | TEXT | Nullable. A custom judge prompt. |
| created_at | DATETIME | UTC. |
| updated_at | DATETIME | UTC. |

A rubric has 2 to 7 levels. Each score is between 0 and 1.

### dataset

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| project_id | INTEGER | FK to `project.id`, ON DELETE CASCADE. |
| name | TEXT | Unique in the project. 1 to 80 characters. |
| source_filename | TEXT | Nullable. The name of the imported CSV file. |
| created_at | DATETIME | UTC. |

### test_case

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| dataset_id | INTEGER | FK to `dataset.id`, ON DELETE CASCADE. |
| external_id | TEXT | Nullable. The ID from the source file. |
| row_index | INTEGER | Position in the dataset. Unique with `dataset_id`. |
| question | TEXT | 1 to 20000 characters. |
| ai_response | TEXT | 1 to 50000 characters. |
| system_prompt | TEXT | Nullable. Overrides the project system prompt. |
| expected_output | TEXT | Nullable. The reference answer. |
| metadata | JSON | Extra CSV columns and other data. |
| created_at | DATETIME | UTC. |
| updated_at | DATETIME | UTC. |

A test case is one question and one AI response. The system instructions
resolve in this order: the case `system_prompt`, then the project
`system_prompt`.

### human_rating

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| case_id | INTEGER | FK to `test_case.id`, ON DELETE CASCADE. |
| rater | TEXT | Default `local`. 60 characters maximum. |
| score | REAL | Nullable. 0 to 1. |
| label | TEXT | Nullable. One rubric label. |
| note | TEXT | Nullable. 2000 characters maximum. |
| created_at | DATETIME | UTC. |

At least one of `score`, `label` or `note` is necessary. A case can have many
ratings. The newest rating is the current human rating.

### judge_run

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| project_id | INTEGER | FK to `project.id`, ON DELETE CASCADE. |
| evaluator_id | INTEGER | FK to `evaluator.id`, ON DELETE RESTRICT. |
| judge_key_id | INTEGER | FK to `api_key.id`, ON DELETE RESTRICT. |
| judge_provider | TEXT | The provider slug at run start. |
| judge_model | TEXT | The model ID at run start. |
| temperature | REAL | 0 to 2. Default 0. |
| status | TEXT | `pending`, `running`, `completed`, `failed`, `cancelled`, `interrupted`. |
| prompt_snapshot | JSON | The evaluator definition at run start. |
| total_items | INTEGER | Count of judgments in this run. |
| completed_items | INTEGER | Count of judgments with status `completed`. |
| failed_items | INTEGER | Count of judgments with status `failed`. |
| created_at | DATETIME | UTC. |
| started_at | DATETIME | Nullable. |
| finished_at | DATETIME | Nullable. |
| error | TEXT | Nullable. A run-level error message. |

`prompt_snapshot` holds the evaluator `kind`, the rubric and the prompt
template. The judge prompt also includes the case text and system prompt at
call time. An evaluator edit does not change an earlier run.

### judgment

| Column | Type | Rule |
|---|---|---|
| id | INTEGER | Primary key. |
| run_id | INTEGER | FK to `judge_run.id`, ON DELETE CASCADE. |
| case_id | INTEGER | FK to `test_case.id`, ON DELETE RESTRICT. |
| status | TEXT | `pending`, `completed`, `failed`, `skipped`. |
| score | REAL | Nullable. 0 to 1. Must match a rubric level score. |
| label | TEXT | Nullable. A rubric level label. |
| explanation | TEXT | Nullable. The judge explanation. |
| raw_output | TEXT | Nullable. The full model reply, for audit. |
| error | TEXT | Nullable. An item-level error message. |
| latency_ms | INTEGER | Nullable. |
| input_tokens | INTEGER | Nullable. |
| output_tokens | INTEGER | Nullable. |
| created_at | DATETIME | UTC. |
| completed_at | DATETIME | Nullable. |

There is one judgment for each pair of run and case: UNIQUE (`run_id`,
`case_id`).

## Indexes and constraints

| Name | Table | Definition | Purpose |
|---|---|---|---|
| `uq_evaluator_name` | evaluator | UNIQUE (`project_id`, `name`) | Names are unique in a project. |
| `uq_dataset_name` | dataset | UNIQUE (`project_id`, `name`) | Names are unique in a project. |
| `uq_case_row` | test_case | UNIQUE (`dataset_id`, `row_index`) | Stable order in a dataset. |
| `ix_case_dataset` | test_case | (`dataset_id`, `row_index`) | List cases in order. |
| `ix_rating_case` | human_rating | (`case_id`, `created_at` DESC) | Latest rating first. |
| `ix_run_project` | judge_run | (`project_id`, `created_at` DESC) | List runs newest first. |
| `uq_run_active` | judge_run | UNIQUE (`project_id`) WHERE `status` IN (`pending`, `running`) | One active run in a project. |
| `uq_judgment` | judgment | UNIQUE (`run_id`, `case_id`) | One score for each case in a run. |
| `ix_judgment_run_status` | judgment | (`run_id`, `status`) | Run progress and filters. |
| `ix_judgment_case` | judgment | (`case_id`) | Case history. |

The checks below are SQLite `CHECK` constraints:

- `vault.id = 1`
- `api_key.provider IN ('openrouter','xiaomi','google','anthropic','openai')`
- `evaluator.kind IN ('instruction_alignment')`
- `judge_run.temperature >= 0 AND judge_run.temperature <= 2`
- `judgment.score IS NULL OR (judgment.score >= 0 AND judgment.score <= 1)`
- `human_rating.score IS NULL OR (human_rating.score >= 0 AND human_rating.score <= 1)`

## Delete rules

| Action | Result |
|---|---|
| Delete a project | Delete its datasets, cases, ratings, evaluators, runs and judgments. Stop an active run. |
| Delete a dataset | Refuse with 409 when any judgment uses a case in the dataset. |
| Delete a test case | Refuse with 409 when a judgment uses the case. |
| Delete an evaluator | Refuse with 409 when a run uses it or it is a project default. |
| Delete an API key | Refuse with 409 when a project default or a run uses it. |
| Delete a human rating | Always permitted. |

## Database settings

- Engine: SQLite 3 with SQLAlchemy 2.1 and Alembic 1.20.
- `PRAGMA journal_mode=WAL` for concurrent reads during a run.
- `PRAGMA foreign_keys=ON` on each connection.
- `PRAGMA busy_timeout=5000` to wait for a short write lock.
- All times are UTC. The API shows ISO 8601 text.
- JSON columns use SQLAlchemy `JSON`, stored as text in SQLite.
- The database file is `evalshelf.db` in `EVALSHELF_DATA_DIR`.

## Open review points

1. The vault verifier uses a fixed check text. The encryption key is derived
   with scrypt from a passphrase of 10 characters minimum. The default cost
   (n=2^15, r=8, p=1) takes about 0.1 to 0.3 seconds on a laptop.
2. A run is one evaluator over a selected set of cases. A future version can
   add many evaluators for each case.
3. Human scores use the 0 to 1 scale for direct comparison with rubric
   scores. Labels remain free text.
