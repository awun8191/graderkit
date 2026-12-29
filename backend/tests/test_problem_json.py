from fastapi.testclient import TestClient


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["type"] == "about:blank"
    assert body["title"] == title
    assert body["status"] == status
    assert "detail" in body
    return body


def test_health_still_works(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_provider_catalog_reflects_overrides(client):
    response = client.get("/api/v1/providers")
    assert response.status_code == 200
    items = response.json()["items"]
    assert [item["slug"] for item in items] == [
        "openrouter",
        "xiaomi",
        "google",
        "anthropic",
        "openai",
    ]
    by_slug = {item["slug"]: item for item in items}
    assert by_slug["openai"]["base_url"] == "https://mock.openai.test/v1"
    assert by_slug["openai"]["api_style"] == "openai_compatible"
    assert by_slug["anthropic"]["api_style"] == "anthropic"
    assert by_slug["google"]["api_style"] == "gemini"
    assert by_slug["xiaomi"]["name"]
    for item in items:
        assert item["name"]
        assert "docs_url" in item and item["docs_url"]


def test_unknown_route_is_problem_404(client):
    response = client.get("/api/v1/nope")
    _assert_problem(response, 404, "Not found")


def test_method_not_allowed_is_problem_405(client):
    response = client.put("/api/v1/keys")
    _assert_problem(response, 405, "Method not allowed")


def test_validation_error_has_field_errors(client):
    response = client.post(
        "/api/v1/vault/setup",
        json={"passphrase": "short"},
    )
    body = _assert_problem(response, 422, "Validation failed")
    fields = {error["field"] for error in body["errors"]}
    assert "passphrase" in fields
    assert all("message" in error for error in body["errors"])


def test_unexpected_error_is_problem_500_without_traceback(app):
    @app.get("/api/v1/_boom")
    async def boom():
        raise RuntimeError("secret failure details")

    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/api/v1/_boom")

    body = _assert_problem(response, 500, "Internal server error")
    assert body["detail"] == "An unexpected error occurred."
    assert "secret failure details" not in response.text
    assert "Traceback" not in response.text
