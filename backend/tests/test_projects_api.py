from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from graderkit.models import Evaluator


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["status"] == status
    assert body["title"] == title
    assert "detail" in body
    return body


def _create_project(client, name="Demo", description=None):
    payload = {"name": name}
    if description is not None:
        payload["description"] = description
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201
    return response.json()


def test_project_crud_and_defaults(unlocked_client):
    client = unlocked_client
    assert client.get("/api/v1/projects").json() == {"items": []}

    created = _create_project(client, "Alpha", "First project")
    assert set(created) == {
        "id",
        "name",
        "description",
        "system_prompt",
        "judge_key_id",
        "judge_model",
        "default_evaluator_id",
        "created_at",
        "updated_at",
    }
    assert created["name"] == "Alpha"
    assert created["description"] == "First project"
    assert created["system_prompt"] is None
    assert created["judge_key_id"] is None
    assert created["judge_model"] is None
    assert created["default_evaluator_id"] is None
    assert created["created_at"].endswith("Z")
    assert created["updated_at"].endswith("Z")
    datetime.fromisoformat(created["created_at"])

    minimal = _create_project(client, "Beta")
    assert minimal["description"] is None

    fetched = client.get(f"/api/v1/projects/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == created

    listed = client.get("/api/v1/projects")
    assert listed.status_code == 200
    items = listed.json()["items"]
    assert [item["name"] for item in items] == ["Alpha", "Beta"]
    for item in items:
        assert item["dataset_count"] == 0
        assert item["case_count"] == 0
        assert item["run_count"] == 0
        assert item["last_run_at"] is None

    patched = client.patch(
        f"/api/v1/projects/{created['id']}",
        json={
            "name": "Alpha renamed",
            "description": None,
            "system_prompt": "Be strict.",
            "judge_model": "gpt-4o",
        },
    )
    assert patched.status_code == 200
    body = patched.json()
    assert body["name"] == "Alpha renamed"
    assert body["description"] is None
    assert body["system_prompt"] == "Be strict."
    assert body["judge_model"] == "gpt-4o"

    empty_patch = client.patch(f"/api/v1/projects/{created['id']}", json={})
    _assert_problem(empty_patch, 422, "Validation failed")

    null_name = client.patch(f"/api/v1/projects/{created['id']}", json={"name": None})
    _assert_problem(null_name, 422, "Validation failed")

    bad_name = client.patch(f"/api/v1/projects/{created['id']}", json={"name": "x" * 81})
    _assert_problem(bad_name, 422, "Validation failed")

    _assert_problem(client.get("/api/v1/projects/999"), 404, "Not found")
    _assert_problem(client.patch("/api/v1/projects/999", json={"name": "x"}), 404, "Not found")
    _assert_problem(client.delete("/api/v1/projects/999"), 404, "Not found")

    deleted = client.delete(f"/api/v1/projects/{minimal['id']}")
    assert deleted.status_code == 204
    assert deleted.content == b""
    _assert_problem(client.get(f"/api/v1/projects/{minimal['id']}"), 404, "Not found")


def test_project_reference_validation_and_key_protection(unlocked_client, app):
    client = unlocked_client
    key = client.post(
        "/api/v1/keys",
        json={"provider": "openai", "label": "Judge", "api_key": "sk-test-1234"},
    )
    assert key.status_code == 201
    key_id = key.json()["id"]

    project = _create_project(client, "Refs")
    project_id = project["id"]
    other = _create_project(client, "Other")

    with Session(app.state.engine) as session:
        own_evaluator = Evaluator(
            project_id=project_id,
            name="Own",
            kind="instruction_alignment",
            rubric={"levels": []},
            created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
        other_evaluator = Evaluator(
            project_id=other["id"],
            name="Other",
            kind="instruction_alignment",
            rubric={"levels": []},
            created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
        session.add_all([own_evaluator, other_evaluator])
        session.commit()
        own_id = own_evaluator.id
        other_id = other_evaluator.id

    missing_key = client.patch(f"/api/v1/projects/{project_id}", json={"judge_key_id": 999})
    body = _assert_problem(missing_key, 422, "Validation failed")
    assert body["errors"] == [{"field": "judge_key_id", "message": "Choose a stored key."}]

    missing_eval = client.patch(
        f"/api/v1/projects/{project_id}", json={"default_evaluator_id": 999}
    )
    body = _assert_problem(missing_eval, 422, "Validation failed")
    assert body["errors"] == [
        {
            "field": "default_evaluator_id",
            "message": "Choose an evaluator from this project.",
        }
    ]

    foreign_eval = client.patch(
        f"/api/v1/projects/{project_id}", json={"default_evaluator_id": other_id}
    )
    body = _assert_problem(foreign_eval, 422, "Validation failed")
    assert body["errors"][0]["field"] == "default_evaluator_id"

    both_bad = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"judge_key_id": 999, "default_evaluator_id": 999},
    )
    body = _assert_problem(both_bad, 422, "Validation failed")
    assert {error["field"] for error in body["errors"]} == {
        "judge_key_id",
        "default_evaluator_id",
    }

    valid = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"judge_key_id": key_id, "default_evaluator_id": own_id},
    )
    assert valid.status_code == 200
    assert valid.json()["judge_key_id"] == key_id
    assert valid.json()["default_evaluator_id"] == own_id

    conflict = client.delete(f"/api/v1/keys/{key_id}")
    body = _assert_problem(conflict, 409, "Conflict")
    assert body["detail"] == "A project or run uses this key. Select a new judge key first."

    cleared = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"judge_key_id": None, "default_evaluator_id": None},
    )
    assert cleared.status_code == 200
    assert cleared.json()["judge_key_id"] is None
    assert cleared.json()["default_evaluator_id"] is None

    assert client.delete(f"/api/v1/keys/{key_id}").status_code == 204
    _assert_problem(client.delete(f"/api/v1/keys/{key_id}"), 404, "Not found")

    reattached = client.patch(
        f"/api/v1/projects/{project_id}", json={"default_evaluator_id": own_id}
    )
    assert reattached.status_code == 200
    assert client.delete(f"/api/v1/projects/{project_id}").status_code == 204
    with Session(app.state.engine) as session:
        remaining = session.scalar(
            select(func.count()).select_from(Evaluator).where(Evaluator.project_id == project_id)
        )
        assert remaining == 0
        other_count = session.scalar(
            select(func.count()).select_from(Evaluator).where(Evaluator.project_id == other["id"])
        )
        assert other_count == 1


def test_project_counts(client):
    project = _create_project(client, "Counts")
    project_id = project["id"]
    dataset_id = client.post(
        f"/api/v1/projects/{project_id}/datasets", json={"name": "One"}
    ).json()["id"]
    client.post(f"/api/v1/projects/{project_id}/datasets", json={"name": "Two"})
    imported = client.post(
        f"/api/v1/datasets/{dataset_id}/import",
        files={
            "file": (
                "cases.csv",
                "question,response\nq1,r1\nq2,r2\n",
                "text/csv",
            )
        },
        data={"question_column": "question", "response_column": "response"},
    )
    assert imported.status_code == 200
    assert imported.json()["imported"] == 2

    summary = client.get("/api/v1/projects").json()["items"][0]
    assert summary["dataset_count"] == 2
    assert summary["case_count"] == 2
    assert summary["run_count"] == 0
    assert summary["last_run_at"] is None


def test_project_delete_cascades_datasets_and_cases(unlocked_client, app):
    from sqlalchemy import func, select
    from sqlalchemy.orm import Session

    from graderkit.models import Dataset, TestCase

    client = unlocked_client
    project = _create_project(client, "Cascade")
    project_id = project["id"]
    dataset = client.post(f"/api/v1/projects/{project_id}/datasets", json={"name": "Data"}).json()
    imported = client.post(
        f"/api/v1/datasets/{dataset['id']}/import",
        files={"file": ("c.csv", "question,response\nq,r\n", "text/csv")},
        data={"question_column": "question", "response_column": "response"},
    )
    assert imported.status_code == 200
    assert imported.json()["case_count"] == 1

    deleted = client.delete(f"/api/v1/projects/{project_id}")
    assert deleted.status_code == 204
    _assert_problem(client.get(f"/api/v1/datasets/{dataset['id']}"), 404, "Not found")

    with Session(app.state.engine) as session:
        datasets = session.scalar(select(func.count()).select_from(Dataset))
        cases = session.scalar(select(func.count()).select_from(TestCase))
    assert datasets == 0
    assert cases == 0
