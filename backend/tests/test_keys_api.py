from datetime import datetime

import httpx
import pytest
import respx
from sqlalchemy.orm import Session

from graderkit.models import ApiKey
from graderkit.providers.base import ModelInfo
from graderkit.providers.cache import ModelCache

PASSPHRASE = "correct horse battery staple"
API_KEY = "sk-test-secret-value-4f2a"


def _create_key(client, *, provider="openai", label="Test key", api_key=API_KEY):
    return client.post(
        "/api/v1/keys",
        json={"provider": provider, "label": label, "api_key": api_key},
    )


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["status"] == status
    assert body["title"] == title
    assert "detail" in body
    return body


def test_keys_require_unlocked_vault(client):
    created = _create_key(client)
    body = _assert_problem(created, 423, "Vault locked")
    assert body["detail"] == "Unlock the vault to use stored keys."
    assert client.get("/api/v1/keys").json() == {"items": []}
    _assert_problem(client.post("/api/v1/keys/1/test"), 423, "Vault locked")
    _assert_problem(client.get("/api/v1/keys/1/models"), 423, "Vault locked")


def test_create_list_delete_key(unlocked_client, app):
    response = _create_key(unlocked_client)
    assert response.status_code == 201
    body = response.json()
    assert set(body) == {
        "id",
        "provider",
        "label",
        "hint",
        "created_at",
        "last_tested_at",
        "last_test_ok",
        "last_error",
    }
    assert body["provider"] == "openai"
    assert body["label"] == "Test key"
    assert body["hint"] == "4f2a"
    assert body["last_tested_at"] is None
    assert body["last_test_ok"] is None
    assert body["last_error"] is None
    assert body["created_at"].endswith("Z")
    datetime.fromisoformat(body["created_at"])
    assert API_KEY not in response.text
    assert "api_key" not in body

    with Session(app.state.engine) as session:
        row = session.get(ApiKey, body["id"])
        assert row is not None
        assert row.provider == "openai"
        assert row.label == "Test key"
        assert row.hint == "4f2a"
        assert len(row.nonce) == 12
        assert len(row.ciphertext) == len(API_KEY) + 16
        assert API_KEY.encode() not in row.ciphertext
        assert API_KEY.encode() not in row.nonce

    database_files = list(app.state.settings.data_dir.glob("graderkit.db*"))
    assert database_files
    for path in database_files:
        assert API_KEY.encode() not in path.read_bytes()

    listed = unlocked_client.get("/api/v1/keys")
    assert listed.status_code == 200
    assert listed.json() == {"items": [body]}
    assert API_KEY not in listed.text

    missing = unlocked_client.delete("/api/v1/keys/999")
    _assert_problem(missing, 404, "Not found")

    deleted = unlocked_client.delete(f"/api/v1/keys/{body['id']}")
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert unlocked_client.get("/api/v1/keys").json() == {"items": []}


def test_create_key_validation_errors(unlocked_client):
    bad_provider = unlocked_client.post(
        "/api/v1/keys",
        json={"provider": "nope", "label": "x", "api_key": API_KEY},
    )
    body = _assert_problem(bad_provider, 422, "Validation failed")
    assert "provider" in {error["field"] for error in body["errors"]}

    short_key = unlocked_client.post(
        "/api/v1/keys",
        json={"provider": "openai", "label": "x", "api_key": "short"},
    )
    body = _assert_problem(short_key, 422, "Validation failed")
    assert "api_key" in {error["field"] for error in body["errors"]}

    long_label = unlocked_client.post(
        "/api/v1/keys",
        json={"provider": "openai", "label": "x" * 61, "api_key": API_KEY},
    )
    body = _assert_problem(long_label, 422, "Validation failed")
    assert "label" in {error["field"] for error in body["errors"]}


def test_key_test_success_and_live_call(unlocked_client):
    key_id = _create_key(unlocked_client).json()["id"]
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://mock.openai.test/v1/models").mock(
            return_value=httpx.Response(
                200,
                json={
                    "data": [
                        {"id": "gpt-4o", "name": "GPT-4o", "context_length": 128000},
                        {"id": "gpt-4o-mini"},
                    ]
                },
            )
        )
        first = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        second = unlocked_client.post(f"/api/v1/keys/{key_id}/test")

    assert route.call_count == 2
    request = route.calls[0].request
    assert request.headers["authorization"] == f"Bearer {API_KEY}"

    for response in (first, second):
        assert response.status_code == 200
        body = response.json()
        assert body["ok"] is True
        assert body["model_count"] == 2
        assert body["latency_ms"] >= 0
        assert body["error"] is None
        assert API_KEY not in response.text

    listed = unlocked_client.get("/api/v1/keys").json()["items"][0]
    assert listed["last_test_ok"] is True
    assert listed["last_error"] is None
    assert listed["last_tested_at"] is not None


def test_key_test_failure_is_200_with_error(unlocked_client):
    key_id = _create_key(unlocked_client).json()["id"]
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://mock.openai.test/v1/models").mock(return_value=httpx.Response(401))
        response = unlocked_client.post(f"/api/v1/keys/{key_id}/test")

    assert response.status_code == 200
    body = response.json()
    assert body["ok"] is False
    assert body["model_count"] == 0
    assert body["latency_ms"] >= 0
    assert body["error"] == "The provider returned HTTP 401 for the model list."
    assert API_KEY not in response.text

    listed = unlocked_client.get("/api/v1/keys").json()["items"][0]
    assert listed["last_test_ok"] is False
    assert listed["last_error"] == body["error"]
    assert listed["last_tested_at"] is not None


@pytest.mark.parametrize(
    ("provider", "models_url", "payload", "headers"),
    [
        (
            "openai",
            "https://mock.openai.test/v1/models",
            {"data": [{"id": "m1", "name": "M1"}]},
            {"authorization": f"Bearer {API_KEY}"},
        ),
        (
            "openrouter",
            "https://mock.openrouter.test/api/v1/models",
            {"data": [{"id": "m1", "name": "M1"}]},
            {"authorization": f"Bearer {API_KEY}"},
        ),
        (
            "xiaomi",
            "https://mock.xiaomi.test/v1/models",
            {"data": [{"id": "m1", "name": "M1"}]},
            {"authorization": f"Bearer {API_KEY}"},
        ),
        (
            "anthropic",
            "https://mock.anthropic.test/v1/models",
            {"data": [{"id": "m1", "display_name": "M1"}]},
            {"x-api-key": API_KEY, "anthropic-version": "2023-06-01"},
        ),
        (
            "google",
            "https://mock.google.test/v1beta/models",
            {
                "models": [
                    {
                        "name": "models/m1",
                        "displayName": "M1",
                        "supportedGenerationMethods": ["generateContent"],
                    }
                ]
            },
            {"x-goog-api-key": API_KEY},
        ),
    ],
)
def test_test_and_models_for_each_provider(unlocked_client, provider, models_url, payload, headers):
    response = _create_key(unlocked_client, provider=provider, label=provider)
    assert response.status_code == 201
    key_id = response.json()["id"]
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(models_url).mock(return_value=httpx.Response(200, json=payload))
        tested = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        models = unlocked_client.get(
            f"/api/v1/keys/{key_id}/models",
            params={"refresh": "true"},
        )

    assert route.call_count == 2
    for call in route.calls:
        for name, value in headers.items():
            assert call.request.headers[name] == value
    assert tested.status_code == 200
    assert tested.json()["ok"] is True
    assert tested.json()["model_count"] == 1
    assert models.status_code == 200
    items = models.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "M1"
    assert API_KEY not in tested.text + models.text


def test_list_models_and_cache(unlocked_client):
    key_id = _create_key(unlocked_client).json()["id"]
    payload = {
        "data": [
            {"id": "m1", "name": "Model One", "context_window": 8192},
            {"id": "m2"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://mock.openai.test/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        first = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        second = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        third = unlocked_client.get(
            f"/api/v1/keys/{key_id}/models",
            params={"refresh": "true"},
        )

    assert route.call_count == 2
    assert route.calls[0].request.headers["authorization"] == f"Bearer {API_KEY}"
    for response in (first, second, third):
        assert response.status_code == 200
        assert response.json() == {
            "items": [
                {
                    "id": "m1",
                    "name": "Model One",
                    "context_window": 8192,
                    "input_price": None,
                    "output_price": None,
                },
                {
                    "id": "m2",
                    "name": "m2",
                    "context_window": None,
                    "input_price": None,
                    "output_price": None,
                },
            ]
        }
        assert API_KEY not in response.text


def test_refresh_bypasses_cache_and_updates_list(unlocked_client):
    key_id = _create_key(unlocked_client).json()["id"]
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://mock.openai.test/v1/models").mock(
            side_effect=[
                httpx.Response(200, json={"data": [{"id": "gpt-old"}]}),
                httpx.Response(200, json={"data": [{"id": "gpt-new"}]}),
            ]
        )
        first = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        cached = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        refreshed = unlocked_client.get(
            f"/api/v1/keys/{key_id}/models",
            params={"refresh": "true"},
        )
        cached_after_refresh = unlocked_client.get(f"/api/v1/keys/{key_id}/models")

    assert route.call_count == 2
    assert [item["id"] for item in first.json()["items"]] == ["gpt-old"]
    assert cached.json() == first.json()
    assert [item["id"] for item in refreshed.json()["items"]] == ["gpt-new"]
    assert cached_after_refresh.json() == refreshed.json()


def test_list_models_provider_error_is_502(unlocked_client):
    key_id = _create_key(unlocked_client).json()["id"]
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://mock.openai.test/v1/models").mock(return_value=httpx.Response(401))
        response = unlocked_client.get(f"/api/v1/keys/{key_id}/models")

    body = _assert_problem(response, 502, "Provider error")
    assert body["detail"] == "The provider returned HTTP 401 for the model list."
    assert API_KEY not in response.text


def test_list_models_unknown_key_is_404(unlocked_client):
    response = unlocked_client.get("/api/v1/keys/999/models")
    _assert_problem(response, 404, "Not found")


def test_delete_unknown_key_404(unlocked_client):
    response = unlocked_client.delete("/api/v1/keys/404")
    _assert_problem(response, 404, "Not found")


def test_model_cache_ttl_and_per_key_isolation(monkeypatch):
    now = [0.0]
    monkeypatch.setattr("graderkit.providers.cache.time.monotonic", lambda: now[0])
    cache = ModelCache()
    models = [ModelInfo(id="m1", name="M1")]
    cache.set(1, models)
    cache.set(2, [ModelInfo(id="m2", name="M2")])

    assert cache.get(1) == models
    assert cache.get(2)[0].id == "m2"
    now[0] = 599.0
    assert cache.get(1) == models
    now[0] = 600.0
    assert cache.get(1) is None
    cache.delete(2)
    assert cache.get(2) is None
