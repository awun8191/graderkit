import codecs
import csv
import io

import pytest

from graderkit.services import csv_service


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["status"] == status
    assert body["title"] == title
    assert "detail" in body
    return body


def _create_project(client, name="Data project"):
    response = client.post("/api/v1/projects", json={"name": name})
    assert response.status_code == 201
    return response.json()


def _create_dataset(client, project_id, name="Main"):
    response = client.post(
        f"/api/v1/projects/{project_id}/datasets",
        json={"name": name},
    )
    assert response.status_code == 201
    return response.json()


def _preview(client, content: bytes):
    return client.post(
        "/api/v1/csv/preview",
        files={"file": ("sample.csv", content, "text/csv")},
    )


def _import(
    client,
    dataset_id,
    content: bytes,
    *,
    filename="sample.csv",
    **fields,
):
    data = {
        "question_column": fields.pop("question_column", "question"),
        "response_column": fields.pop("response_column", "response"),
    }
    data.update({key: str(value) for key, value in fields.items()})
    return client.post(
        f"/api/v1/datasets/{dataset_id}/import",
        files={"file": (filename, content, "text/csv")},
        data=data,
    )


def _case_items(client, project_id, **params):
    response = client.get(f"/api/v1/projects/{project_id}/cases", params=params)
    assert response.status_code == 200
    return response.json()


def test_dataset_create_list_get_delete_and_duplicate(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    project_id = project["id"]
    assert client.get(f"/api/v1/projects/{project_id}/datasets").json() == {"items": []}

    created = _create_dataset(client, project_id, "Main")
    assert set(created) == {
        "id",
        "project_id",
        "name",
        "source_filename",
        "case_count",
        "created_at",
    }
    assert created["project_id"] == project_id
    assert created["name"] == "Main"
    assert created["source_filename"] is None
    assert created["case_count"] == 0
    assert created["created_at"].endswith("Z")

    second = _create_dataset(client, project_id, "Second")
    duplicate = client.post(
        f"/api/v1/projects/{project_id}/datasets",
        json={"name": "Main"},
    )
    _assert_problem(duplicate, 409, "Conflict")

    listed = client.get(f"/api/v1/projects/{project_id}/datasets")
    assert listed.status_code == 200
    assert [item["name"] for item in listed.json()["items"]] == ["Main", "Second"]

    fetched = client.get(f"/api/v1/datasets/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == created

    _assert_problem(client.get("/api/v1/projects/999/datasets"), 404, "Not found")
    _assert_problem(
        client.post("/api/v1/projects/999/datasets", json={"name": "x"}),
        404,
        "Not found",
    )
    _assert_problem(client.get("/api/v1/datasets/999"), 404, "Not found")
    _assert_problem(client.delete("/api/v1/datasets/999"), 404, "Not found")

    deleted = client.delete(f"/api/v1/datasets/{second['id']}")
    assert deleted.status_code == 204
    assert deleted.content == b""
    _assert_problem(client.get(f"/api/v1/datasets/{second['id']}"), 404, "Not found")


def test_dataset_name_validation(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    response = client.post(
        f"/api/v1/projects/{project['id']}/datasets",
        json={"name": ""},
    )
    body = _assert_problem(response, 422, "Validation failed")
    assert "name" in {error["field"] for error in body["errors"]}


def test_csv_preview_comma_bom_quotes_and_limit(unlocked_client):
    client = unlocked_client
    rows = [
        "question,response,notes",
        '"What is 2+2, really?","The answer is ""4"".","line one\nline two"',
        "q2,r2,n2",
        "q3,r3,n3",
        "q4,r4,n4",
        "q5,r5,n5",
        "q6,r6,n6",
    ]
    content = codecs.BOM_UTF8 + ("\r\n".join(rows) + "\r\n").encode("utf-8")
    response = _preview(client, content)
    assert response.status_code == 200
    body = response.json()
    assert body["encoding"] == "utf-8-sig"
    assert body["delimiter"] == ","
    assert body["columns"] == ["question", "response", "notes"]
    assert body["row_count"] == 6
    assert len(body["sample_rows"]) == 5
    assert body["sample_rows"][0] == {
        "question": "What is 2+2, really?",
        "response": 'The answer is "4".',
        "notes": "line one\nline two",
    }
    assert body["sample_rows"][4]["question"] == "q5"


@pytest.mark.parametrize(
    ("content", "delimiter"),
    [
        (b"question;response\nq1;r1\n", ";"),
        (b"question\tresponse\nq1\tr1\n", "\t"),
        (b"question,response\nq1,r1\n", ","),
    ],
)
def test_csv_preview_detects_delimiter(unlocked_client, content, delimiter):
    response = _preview(unlocked_client, content)
    assert response.status_code == 200
    body = response.json()
    assert body["delimiter"] == delimiter
    assert body["columns"] == ["question", "response"]
    assert body["row_count"] == 1
    assert body["sample_rows"] == [{"question": "q1", "response": "r1"}]


def test_csv_preview_header_only_and_empty(unlocked_client):
    client = unlocked_client
    header_only = _preview(client, b"question,response\n")
    assert header_only.status_code == 200
    assert header_only.json()["row_count"] == 0
    assert header_only.json()["sample_rows"] == []

    for content in (b"", b"\n\n", codecs.BOM_UTF8):
        body = _assert_problem(_preview(client, content), 422, "Validation failed")
        assert body["errors"][0]["field"] == "file"


def test_csv_preview_rejects_non_utf8(unlocked_client):
    content = "question,response\nq,café\n".encode("latin-1")
    body = _assert_problem(_preview(unlocked_client, content), 422, "Validation failed")
    assert body["errors"][0]["field"] == "file"
    assert "UTF-8" in body["errors"][0]["message"]


def test_csv_preview_oversized(unlocked_client, monkeypatch):
    assert csv_service.MAX_UPLOAD_BYTES == 10 * 1024 * 1024
    monkeypatch.setattr(csv_service, "MAX_UPLOAD_BYTES", 20)
    response = _preview(unlocked_client, b"question,response\n" + b"x" * 30)
    body = _assert_problem(response, 413, "File too large")
    assert "10 MB" in body["detail"]


def test_csv_import_mapping_skip_rows_and_metadata(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    project_id = project["id"]
    dataset = _create_dataset(client, project_id, "Imported")
    dataset_id = dataset["id"]
    content = (
        b"external_id,question,response,system,expected,note\n"
        b'e1,"What is 2+2?","4","You are exact.","4","keep"\n'
        b",,,,,\n"
        b"e3,,Answer,,,\n"
        b"e4,Question only,,,,\n"
        b'e5,"Second, q","Line1\nLine2",,,\n'
    )
    response = _import(
        client,
        dataset_id,
        content,
        question_column="question",
        response_column="response",
        system_prompt_column="system",
        expected_output_column="expected",
        external_id_column="external_id",
    )
    assert response.status_code == 200
    body = response.json()
    assert body == {
        "dataset_id": dataset_id,
        "imported": 2,
        "skipped": 3,
        "errors": [
            {"row": 2, "message": "The row is empty."},
            {"row": 3, "message": "The question is empty."},
            {"row": 4, "message": "The response is empty."},
        ],
        "case_count": 2,
    }

    dataset_out = client.get(f"/api/v1/datasets/{dataset_id}").json()
    assert dataset_out["source_filename"] == "sample.csv"
    assert dataset_out["case_count"] == 2

    page = _case_items(client, project_id, dataset_id=dataset_id)
    assert page["total"] == 2
    assert page["pages"] == 1
    first, second = page["items"]
    assert first["row_index"] == 1
    assert first["external_id"] == "e1"
    assert first["question"] == "What is 2+2?"
    assert first["ai_response"] == "4"
    assert first["system_prompt"] == "You are exact."
    assert first["expected_output"] == "4"
    assert first["metadata"] == {"note": "keep"}
    assert second["row_index"] == 2
    assert second["external_id"] == "e5"
    assert second["question"] == "Second, q"
    assert second["ai_response"] == "Line1\nLine2"
    assert second["system_prompt"] is None
    assert second["expected_output"] is None
    assert second["metadata"] == {}

    follow_up = _import(
        client,
        dataset_id,
        b"question,response\nthird,3\n",
        filename="more.csv",
    )
    assert follow_up.status_code == 200
    assert follow_up.json()["imported"] == 1
    assert follow_up.json()["skipped"] == 0
    assert follow_up.json()["errors"] == []
    assert follow_up.json()["case_count"] == 3
    assert client.get(f"/api/v1/datasets/{dataset_id}").json()["source_filename"] == "more.csv"

    items = _case_items(client, project_id, dataset_id=dataset_id)["items"]
    assert [item["row_index"] for item in items] == [1, 2, 3]
    assert items[2]["question"] == "third"


def test_csv_import_enforces_case_field_length_limits(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    dataset = _create_dataset(client, project["id"], "Limits")
    rows = [
        ["e" * 200, "q" * 20000, "r" * 50000, "s" * 20000, "o" * 20000],
        ["e" * 201, "q", "r", "", ""],
        ["e2", "q" * 20001, "r", "", ""],
        ["e3", "q", "r" * 50001, "", ""],
        ["e4", "q", "r", "s" * 20001, ""],
        ["e5", "q", "r", "", "o" * 20001],
        ["e6", "q" * 20001, "r" * 50001, "", ""],
    ]
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(["external_id", "question", "response", "system", "expected"])
    writer.writerows(rows)
    response = _import(
        client,
        dataset["id"],
        buffer.getvalue().encode(),
        question_column="question",
        response_column="response",
        system_prompt_column="system",
        expected_output_column="expected",
        external_id_column="external_id",
    )
    assert response.status_code == 200
    body = response.json()
    assert body["imported"] == 1
    assert body["skipped"] == 6
    assert body["case_count"] == 1
    assert body["errors"] == [
        {"row": 2, "message": "The external_id exceeds the 200 character limit."},
        {"row": 3, "message": "The question exceeds the 20000 character limit."},
        {"row": 4, "message": "The ai_response exceeds the 50000 character limit."},
        {"row": 5, "message": "The system_prompt exceeds the 20000 character limit."},
        {"row": 6, "message": "The expected_output exceeds the 20000 character limit."},
        {
            "row": 7,
            "message": (
                "The question exceeds the 20000 character limit. "
                "The ai_response exceeds the 50000 character limit."
            ),
        },
    ]
    page = _case_items(client, project["id"], dataset_id=dataset["id"])
    assert page["total"] == 1
    item = page["items"][0]
    assert len(item["external_id"]) == 200
    assert len(item["question"]) == 20000
    assert len(item["ai_response"]) == 50000
    assert len(item["system_prompt"]) == 20000
    assert len(item["expected_output"]) == 20000


def test_csv_import_without_header(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    dataset = _create_dataset(client, project["id"], "No header")
    response = _import(
        client,
        dataset["id"],
        b"Q1,R1\nQ2,R2\n",
        question_column="column_1",
        response_column="column_2",
        has_header="false",
    )
    assert response.status_code == 200
    assert response.json()["imported"] == 2

    items = _case_items(client, project["id"], dataset_id=dataset["id"])["items"]
    assert [item["question"] for item in items] == ["Q1", "Q2"]


def test_csv_import_mapping_validation(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    dataset = _create_dataset(client, project["id"], "Mapping")
    content = b"question,response\nq,r\n"

    missing = _import(
        client,
        dataset["id"],
        content,
        question_column="missing",
        response_column="also_missing",
        system_prompt_column="nope",
        expected_output_column="nada",
        external_id_column="gone",
    )
    body = _assert_problem(missing, 422, "Validation failed")
    assert {error["field"] for error in body["errors"]} == {
        "question_column",
        "response_column",
        "system_prompt_column",
        "expected_output_column",
        "external_id_column",
    }

    missing_form = client.post(
        f"/api/v1/datasets/{dataset['id']}/import",
        files={"file": ("c.csv", content, "text/csv")},
        data={"response_column": "response"},
    )
    body = _assert_problem(missing_form, 422, "Validation failed")
    assert "question_column" in {error["field"] for error in body["errors"]}

    no_dataset = client.post(
        "/api/v1/datasets/999/import",
        files={"file": ("c.csv", content, "text/csv")},
        data={"question_column": "question", "response_column": "response"},
    )
    _assert_problem(no_dataset, 404, "Not found")

    empty = _import(client, dataset["id"], b"")
    _assert_problem(empty, 422, "Validation failed")

    oversized = _import(client, dataset["id"], b"question,response\n" + b"x" * (10 * 1024 * 1024))
    _assert_problem(oversized, 413, "File too large")


def test_csv_export_header_quoting_and_formula_guard(unlocked_client):
    client = unlocked_client
    project = _create_project(client)
    dataset = _create_dataset(client, project["id"], "Export")
    dataset_id = dataset["id"]

    content = (
        b"external_id,question,response,system,expected\n"
        b'-1,"=cmd|""calc"", with comma","+SUM(A1)","@system","-expected"\n'
        b"e2,plain,simple response,,\n"
        b'e3,"multi\nline",has "quote",,\n'
    )
    imported = _import(
        client,
        dataset_id,
        content,
        question_column="question",
        response_column="response",
        system_prompt_column="system",
        expected_output_column="expected",
        external_id_column="external_id",
    )
    assert imported.status_code == 200
    assert imported.json()["imported"] == 3

    response = client.get(f"/api/v1/datasets/{dataset_id}/export")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert (
        response.headers["content-disposition"]
        == f'attachment; filename="dataset-{dataset_id}-cases.csv"'
    )
    parsed = list(csv.reader(io.StringIO(response.text)))
    assert parsed[0] == [
        "external_id",
        "question",
        "ai_response",
        "system_prompt",
        "expected_output",
        "created_at",
    ]
    assert parsed[1][:5] == [
        "'-1",
        '\'=cmd|"calc", with comma',
        "'+SUM(A1)",
        "'@system",
        "'-expected",
    ]
    assert parsed[1][5].endswith("Z")
    assert parsed[2][:5] == ["e2", "plain", "simple response", "", ""]
    assert parsed[3][:5] == ["e3", "multi\nline", 'has "quote"', "", ""]
    assert "\r\n" in response.text
    assert '"\'=cmd|""calc"", with comma"' in response.text

    empty_project = _create_project(client, "Empty export")
    empty_dataset = _create_dataset(client, empty_project["id"], "Empty")
    empty_export = client.get(f"/api/v1/datasets/{empty_dataset['id']}/export")
    assert empty_export.status_code == 200
    assert list(csv.reader(io.StringIO(empty_export.text))) == [list(csv_service.EXPORT_COLUMNS)]

    _assert_problem(client.get("/api/v1/datasets/999/export"), 404, "Not found")
