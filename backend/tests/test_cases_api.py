from sqlalchemy import select
from sqlalchemy.orm import Session

from graderkit.models import TestCase as CaseRecord


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["status"] == status
    assert body["title"] == title
    assert "detail" in body
    return body


def _setup_project(client):
    project = client.post("/api/v1/projects", json={"name": "Cases"}).json()
    project_id = project["id"]
    dataset_a = client.post(f"/api/v1/projects/{project_id}/datasets", json={"name": "A"}).json()
    dataset_b = client.post(f"/api/v1/projects/{project_id}/datasets", json={"name": "B"}).json()
    a_content = (
        b"question,response\n"
        b"alpha,response one needle\n"
        b"beta,plain response\n"
        b"gamma,has needle in response\n"
        b"delta,fourth\n"
    )
    b_content = b"question,response\nepsilon,fifth\nzeta,sixth\n"
    imported_a = client.post(
        f"/api/v1/datasets/{dataset_a['id']}/import",
        files={"file": ("a.csv", a_content, "text/csv")},
        data={"question_column": "question", "response_column": "response"},
    )
    imported_b = client.post(
        f"/api/v1/datasets/{dataset_b['id']}/import",
        files={"file": ("b.csv", b_content, "text/csv")},
        data={"question_column": "question", "response_column": "response"},
    )
    assert imported_a.status_code == 200
    assert imported_b.status_code == 200
    assert imported_a.json()["case_count"] == 4
    assert imported_b.json()["case_count"] == 2
    return project_id, dataset_a["id"], dataset_b["id"]


def test_case_list_filters_sort_pagination(unlocked_client):
    client = unlocked_client
    project_id, dataset_a_id, dataset_b_id = _setup_project(client)

    default = client.get(f"/api/v1/projects/{project_id}/cases")
    assert default.status_code == 200
    body = default.json()
    assert body["total"] == 6
    assert body["page"] == 1
    assert body["limit"] == 25
    assert body["pages"] == 1
    assert [item["question"] for item in body["items"]] == [
        "alpha",
        "epsilon",
        "beta",
        "zeta",
        "gamma",
        "delta",
    ]
    assert set(body["items"][0]) == {
        "id",
        "dataset_id",
        "external_id",
        "row_index",
        "question",
        "ai_response",
        "system_prompt",
        "expected_output",
        "metadata",
        "created_at",
    }

    filtered = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"dataset_id": dataset_a_id},
    ).json()
    assert filtered["total"] == 4
    assert {item["dataset_id"] for item in filtered["items"]} == {dataset_a_id}
    assert [item["row_index"] for item in filtered["items"]] == [1, 2, 3, 4]

    for query in ("needle", "NEEDLE"):
        matched = client.get(
            f"/api/v1/projects/{project_id}/cases",
            params={"q": query},
        ).json()
        assert matched["total"] == 2
        assert {item["question"] for item in matched["items"]} == {"alpha", "gamma"}

    page_two = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"page": 2, "limit": 2},
    ).json()
    assert page_two["total"] == 6
    assert page_two["page"] == 2
    assert page_two["limit"] == 2
    assert page_two["pages"] == 3
    assert [item["question"] for item in page_two["items"]] == ["beta", "zeta"]

    beyond = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"page": 10, "limit": 2},
    ).json()
    assert beyond["items"] == []
    assert beyond["total"] == 6

    sorted_asc = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"dataset_id": dataset_a_id, "sort": "question", "order": "asc"},
    ).json()
    assert [item["question"] for item in sorted_asc["items"]] == [
        "alpha",
        "beta",
        "delta",
        "gamma",
    ]
    sorted_desc = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"dataset_id": dataset_a_id, "sort": "question", "order": "desc"},
    ).json()
    assert [item["question"] for item in sorted_desc["items"]] == [
        "gamma",
        "delta",
        "beta",
        "alpha",
    ]

    for sort in ("created_at", "updated_at"):
        response = client.get(
            f"/api/v1/projects/{project_id}/cases",
            params={"sort": sort, "order": "desc"},
        )
        assert response.status_code == 200
        assert response.json()["total"] == 6

    bad_sort = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"sort": "name"},
    )
    body = _assert_problem(bad_sort, 422, "Validation failed")
    assert "sort" in {error["field"] for error in body["errors"]}

    bad_order = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"order": "sideways"},
    )
    body = _assert_problem(bad_order, 422, "Validation failed")
    assert "order" in {error["field"] for error in body["errors"]}

    _assert_problem(
        client.get(f"/api/v1/projects/{project_id}/cases", params={"limit": 101}),
        422,
        "Validation failed",
    )
    _assert_problem(
        client.get(f"/api/v1/projects/{project_id}/cases", params={"page": 0}),
        422,
        "Validation failed",
    )
    _assert_problem(
        client.get(
            f"/api/v1/projects/{project_id}/cases",
            params={"q": "x" * 201},
        ),
        422,
        "Validation failed",
    )
    _assert_problem(client.get("/api/v1/projects/999/cases"), 404, "Not found")


def test_case_get_patch_and_delete(unlocked_client, app):
    client = unlocked_client
    project_id, dataset_a_id, dataset_b_id = _setup_project(client)
    items = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"dataset_id": dataset_a_id},
    ).json()["items"]
    case_id = items[0]["id"]
    created_at = items[0]["created_at"]

    fetched = client.get(f"/api/v1/cases/{case_id}")
    assert fetched.status_code == 200
    assert fetched.json() == items[0]
    _assert_problem(client.get("/api/v1/cases/999"), 404, "Not found")

    patched = client.patch(
        f"/api/v1/cases/{case_id}",
        json={
            "question": "alpha edited",
            "ai_response": "response edited",
            "system_prompt": "Use strict grading.",
            "expected_output": "expected",
            "metadata": {"source": "manual"},
        },
    )
    assert patched.status_code == 200
    body = patched.json()
    assert body["question"] == "alpha edited"
    assert body["ai_response"] == "response edited"
    assert body["system_prompt"] == "Use strict grading."
    assert body["expected_output"] == "expected"
    assert body["metadata"] == {"source": "manual"}
    assert body["created_at"] == created_at

    with Session(app.state.engine) as session:
        row = session.scalar(select(CaseRecord).where(CaseRecord.id == case_id))
        assert row is not None
        assert row.updated_at > row.created_at

    cleared = client.patch(
        f"/api/v1/cases/{case_id}",
        json={"system_prompt": None, "expected_output": None},
    )
    assert cleared.status_code == 200
    assert cleared.json()["system_prompt"] is None
    assert cleared.json()["expected_output"] is None

    _assert_problem(
        client.patch(f"/api/v1/cases/{case_id}", json={}),
        422,
        "Validation failed",
    )
    _assert_problem(
        client.patch(f"/api/v1/cases/{case_id}", json={"question": ""}),
        422,
        "Validation failed",
    )
    _assert_problem(
        client.patch(f"/api/v1/cases/{case_id}", json={"metadata": None}),
        422,
        "Validation failed",
    )
    _assert_problem(
        client.patch("/api/v1/cases/999", json={"question": "x"}),
        404,
        "Not found",
    )

    other_case = client.get(
        f"/api/v1/projects/{project_id}/cases",
        params={"dataset_id": dataset_b_id},
    ).json()["items"][0]
    deleted = client.delete(f"/api/v1/cases/{other_case['id']}")
    assert deleted.status_code == 204
    _assert_problem(client.get(f"/api/v1/cases/{other_case['id']}"), 404, "Not found")
    _assert_problem(client.delete(f"/api/v1/cases/{other_case['id']}"), 404, "Not found")

    remaining = client.get(f"/api/v1/projects/{project_id}/cases").json()
    assert remaining["total"] == 5

    assert client.delete(f"/api/v1/datasets/{dataset_a_id}").status_code == 204
    after_dataset = client.get(f"/api/v1/projects/{project_id}/cases").json()
    assert after_dataset["total"] == 1
    assert after_dataset["items"][0]["dataset_id"] == dataset_b_id

    assert client.delete(f"/api/v1/datasets/{dataset_b_id}").status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}/cases").json()["total"] == 0
