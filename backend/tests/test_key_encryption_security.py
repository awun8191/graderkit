"""End-to-end proof that provider API keys are encrypted at rest and never leak."""

import logging

import httpx
import pytest
import respx
from cryptography.exceptions import InvalidTag
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from graderkit.crypto import decrypt_api_key
from graderkit.errors import VaultLocked
from graderkit.models import ApiKey

PASSPHRASE = "correct horse battery staple"
SECRET = "sk-audit-plaintext-9c7d3e1b"
HINT = SECRET[-4:]
OPENAI_MODELS = "https://mock.openai.test/v1/models"
OPENROUTER_MODELS = "https://mock.openrouter.test/api/v1/models"
FORBIDDEN_RESPONSE_FIELDS = {"api_key", "ciphertext", "nonce", "plaintext"}
EXPECTED_KEY_FIELDS = {
    "id",
    "provider",
    "label",
    "hint",
    "created_at",
    "last_tested_at",
    "last_test_ok",
    "last_error",
}
# The full key, the key without its allowed hint, and a middle slice.
SECRET_NEEDLES = (SECRET, SECRET[:-4], SECRET[5:-5])


def _create_key(client, *, label="Audit key", api_key=SECRET, provider="openai"):
    return client.post(
        "/api/v1/keys",
        json={"provider": provider, "label": label, "api_key": api_key},
    )


def _assert_no_secret(value, *, allow_hint: bool = False, where: str = "") -> None:
    if isinstance(value, bytes):
        needles = [needle.encode() for needle in SECRET_NEEDLES]
        if not allow_hint:
            needles.append(HINT.encode())
    else:
        needles = list(SECRET_NEEDLES)
        if not allow_hint:
            needles.append(HINT)
    assert not any(needle in value for needle in needles), f"API key material leaked in {where}"


def _all_json_keys(value) -> set[str]:
    if isinstance(value, dict):
        keys = set(value)
        for item in value.values():
            keys |= _all_json_keys(item)
        return keys
    if isinstance(value, list):
        keys: set[str] = set()
        for item in value:
            keys |= _all_json_keys(item)
        return keys
    return set()


def _assert_response_clean(response, *, allow_hint: bool = False) -> None:
    _assert_no_secret(
        response.text,
        allow_hint=allow_hint,
        where=f"HTTP {response.status_code} response",
    )
    assert FORBIDDEN_RESPONSE_FIELDS.isdisjoint(_all_json_keys(response.json()))


def _checkpoint(app) -> None:
    with app.state.engine.begin() as connection:
        connection.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)")


def _assert_no_secret_on_disk(app) -> None:
    files = sorted(path for path in app.state.settings.data_dir.rglob("*") if path.is_file())
    assert any(path.name.startswith("graderkit.db") for path in files)
    for path in files:
        _assert_no_secret(
            path.read_bytes(),
            allow_hint=True,
            where=f"database file {path.name}",
        )


def _all_stored_values(app) -> list[object]:
    with app.state.engine.connect() as connection:
        rows = connection.exec_driver_sql("SELECT * FROM api_key").fetchall()
    return [value for row in rows for value in row]


def _assert_stored_rows_clean(app) -> None:
    for value in _all_stored_values(app):
        if isinstance(value, (str, bytes)):
            _assert_no_secret(value, allow_hint=True, where="api_key table column")


def _assert_logs_clean(caplog) -> None:
    _assert_no_secret(caplog.text, allow_hint=True, where="captured logs")


def _auth_401_echoing_key() -> httpx.Response:
    return httpx.Response(401, json={"error": f"invalid api key {SECRET}"})


def _invalid_json_echoing_key() -> httpx.Response:
    return httpx.Response(200, text=f"<html>{SECRET}</html>")


def test_stored_key_is_only_ciphertext_on_disk_and_in_the_database(unlocked_client, app, caplog):
    caplog.set_level(logging.DEBUG)

    created = _create_key(unlocked_client)
    assert created.status_code == 201
    body = created.json()
    assert set(body) == EXPECTED_KEY_FIELDS
    assert body["hint"] == HINT
    assert len(body["hint"]) == 4
    _assert_response_clean(created, allow_hint=True)

    table_columns = set(ApiKey.__table__.columns.keys())
    assert {"api_key", "plaintext", "secret", "key_value"}.isdisjoint(table_columns)

    with Session(app.state.engine) as session:
        row = session.get(ApiKey, body["id"])
        assert row is not None
        assert row.hint == HINT
        assert len(row.nonce) == 12
        assert len(row.ciphertext) == len(SECRET.encode("utf-8")) + 16
        assert row.ciphertext != SECRET.encode("utf-8")
        master = app.state.keyring.require()
        assert decrypt_api_key(master, row.nonce, row.ciphertext, "openai") == SECRET.encode()
        with pytest.raises(InvalidTag):
            decrypt_api_key(master, row.nonce, row.ciphertext, "other-provider")

    _assert_stored_rows_clean(app)
    _assert_no_secret_on_disk(app)
    _checkpoint(app)
    _assert_no_secret_on_disk(app)

    listed = unlocked_client.get("/api/v1/keys")
    assert listed.status_code == 200
    assert listed.json() == {"items": [body]}
    assert listed.json()["items"][0]["hint"] == HINT
    assert listed.text.count(HINT) == 1
    _assert_response_clean(listed, allow_hint=True)

    deleted = unlocked_client.delete(f"/api/v1/keys/{body['id']}")
    assert deleted.status_code == 204
    _checkpoint(app)
    _assert_no_secret_on_disk(app)
    _assert_stored_rows_clean(app)
    _assert_logs_clean(caplog)


def test_same_key_stored_twice_gets_distinct_nonce_and_ciphertext(unlocked_client, app):
    first = _create_key(unlocked_client).json()
    second = _create_key(unlocked_client, label="Second key").json()

    with Session(app.state.engine) as session:
        first_row = session.get(ApiKey, first["id"])
        second_row = session.get(ApiKey, second["id"])
        assert first_row is not None
        assert second_row is not None
        assert first_row.nonce != second_row.nonce
        assert first_row.ciphertext != second_row.ciphertext
        assert len(first_row.nonce) == len(second_row.nonce) == 12
        master = app.state.keyring.require()
        for row in (first_row, second_row):
            assert decrypt_api_key(master, row.nonce, row.ciphertext, "openai") == SECRET.encode()

    _assert_no_secret_on_disk(app)


def test_create_key_while_locked_is_rejected_without_storing_plaintext(
    unlocked_client, app, caplog
):
    caplog.set_level(logging.DEBUG)
    locked = unlocked_client.post("/api/v1/vault/lock")
    assert locked.status_code == 200
    assert locked.json() == {"initialized": True, "unlocked": False}

    response = _create_key(unlocked_client)
    assert response.status_code == 423
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["title"] == "Vault locked"
    assert response.json()["detail"] == "Unlock the vault to use stored keys."
    _assert_response_clean(response)

    assert unlocked_client.get("/api/v1/keys").json() == {"items": []}
    with Session(app.state.engine) as session:
        assert session.scalars(select(ApiKey)).all() == []
    _assert_no_secret_on_disk(app)
    _checkpoint(app)
    _assert_no_secret_on_disk(app)
    _assert_logs_clean(caplog)

    unlocked = unlocked_client.post("/api/v1/vault/unlock", json={"passphrase": PASSPHRASE})
    assert unlocked.status_code == 200
    assert unlocked.json() == {"initialized": True, "unlocked": True}
    assert unlocked_client.get("/api/v1/keys").json() == {"items": []}


def test_locked_vault_cannot_decrypt_existing_key(unlocked_client, app, caplog):
    caplog.set_level(logging.DEBUG)
    created = _create_key(unlocked_client)
    key_id = created.json()["id"]
    payload = {"data": [{"id": "m1", "name": "M1"}]}

    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(OPENAI_MODELS).mock(return_value=httpx.Response(200, json=payload))
        warm = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        assert warm.status_code == 200
        assert route.call_count == 1

        locked = unlocked_client.post("/api/v1/vault/lock")
        assert locked.status_code == 200
        assert locked.json() == {"initialized": True, "unlocked": False}
        keyring = app.state.keyring
        assert keyring.unlocked is False
        with pytest.raises(VaultLocked):
            keyring.require()

        test_response = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        models_response = unlocked_client.get(f"/api/v1/keys/{key_id}/models")
        refresh_response = unlocked_client.get(
            f"/api/v1/keys/{key_id}/models",
            params={"refresh": "true"},
        )
        for response in (test_response, models_response, refresh_response):
            assert response.status_code == 423
            assert response.json()["detail"] == "Unlock the vault to use stored keys."
            _assert_response_clean(response)
        assert route.call_count == 1

        listed = unlocked_client.get("/api/v1/keys")
        assert listed.status_code == 200
        assert listed.json()["items"][0]["hint"] == HINT
        _assert_response_clean(listed, allow_hint=True)

        wrong = unlocked_client.post(
            "/api/v1/vault/unlock",
            json={"passphrase": "not the right passphrase"},
        )
        assert wrong.status_code == 401
        assert keyring.unlocked is False
        still_locked = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        assert still_locked.status_code == 423
        assert route.call_count == 1

        unlocked = unlocked_client.post("/api/v1/vault/unlock", json={"passphrase": PASSPHRASE})
        assert unlocked.status_code == 200
        assert unlocked.json() == {"initialized": True, "unlocked": True}
        tested = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        assert tested.status_code == 200
        assert tested.json()["ok"] is True
        assert route.call_count == 2
        assert route.calls[-1].request.headers["authorization"] == f"Bearer {SECRET}"
        _assert_response_clean(tested)

    _assert_no_secret_on_disk(app)
    _assert_logs_clean(caplog)


def test_stored_ciphertext_cannot_be_replayed_under_another_provider(unlocked_client, app, caplog):
    caplog.set_level(logging.DEBUG)
    created = _create_key(unlocked_client)
    key_id = created.json()["id"]

    with Session(app.state.engine) as session:
        row = session.get(ApiKey, key_id)
        assert row is not None
        row.provider = "openrouter"
        session.commit()
        master = app.state.keyring.require()
        with pytest.raises(InvalidTag):
            decrypt_api_key(master, row.nonce, row.ciphertext, row.provider)

    with (
        TestClient(app, raise_server_exceptions=False) as tolerant,
        respx.mock(assert_all_called=False) as mock,
    ):
        openai_route = mock.get(OPENAI_MODELS).mock(
            return_value=httpx.Response(200, json={"data": []})
        )
        openrouter_route = mock.get(OPENROUTER_MODELS).mock(
            return_value=httpx.Response(200, json={"data": []})
        )
        test_response = tolerant.post(f"/api/v1/keys/{key_id}/test")
        models_response = tolerant.get(f"/api/v1/keys/{key_id}/models")

    for response in (test_response, models_response):
        assert response.status_code == 500
        assert response.headers["content-type"].startswith("application/problem+json")
        assert response.json()["detail"] == "An unexpected error occurred."
        _assert_response_clean(response)
    assert openai_route.call_count == 0
    assert openrouter_route.call_count == 0
    _assert_no_secret_on_disk(app)
    _assert_logs_clean(caplog)


@pytest.mark.parametrize(
    ("make_response", "expected_error"),
    [
        (
            _auth_401_echoing_key,
            "The provider returned HTTP 401 for the model list.",
        ),
        (
            _invalid_json_echoing_key,
            "The provider returned invalid JSON for the model list.",
        ),
    ],
)
def test_provider_failure_does_not_store_or_log_echoed_key(
    unlocked_client, app, caplog, make_response, expected_error
):
    caplog.set_level(logging.DEBUG)
    created = _create_key(unlocked_client)
    key_id = created.json()["id"]

    with respx.mock(assert_all_called=False) as mock:
        mock.get(OPENAI_MODELS).mock(side_effect=[make_response(), make_response()])
        tested = unlocked_client.post(f"/api/v1/keys/{key_id}/test")
        models = unlocked_client.get(f"/api/v1/keys/{key_id}/models")

    assert tested.status_code == 200
    assert tested.json()["ok"] is False
    assert tested.json()["error"] == expected_error
    _assert_response_clean(tested)

    assert models.status_code == 502
    assert models.json()["detail"] == expected_error
    _assert_response_clean(models)

    listed = unlocked_client.get("/api/v1/keys")
    assert listed.json()["items"][0]["last_error"] == expected_error
    assert listed.json()["items"][0]["last_test_ok"] is False
    _assert_response_clean(listed, allow_hint=True)

    _assert_stored_rows_clean(app)
    _assert_no_secret_on_disk(app)
    _checkpoint(app)
    _assert_no_secret_on_disk(app)
    _assert_logs_clean(caplog)


def test_validation_errors_do_not_echo_api_key(unlocked_client, app, caplog):
    caplog.set_level(logging.DEBUG)
    overlong = SECRET * 30
    assert len(overlong) > 500

    responses = [
        unlocked_client.post(
            "/api/v1/keys",
            json={"provider": "openai", "label": "x", "api_key": overlong},
        ),
        unlocked_client.post(
            "/api/v1/keys",
            json={"provider": "openai", "label": "x" * 61, "api_key": SECRET},
        ),
    ]
    for response in responses:
        assert response.status_code == 422
        assert response.headers["content-type"].startswith("application/problem+json")
        assert response.json()["title"] == "Validation failed"
        _assert_response_clean(response)

    assert unlocked_client.get("/api/v1/keys").json() == {"items": []}
    _assert_no_secret_on_disk(app)
    _assert_logs_clean(caplog)


def test_model_cache_never_holds_key_material(unlocked_client, app):
    created = _create_key(unlocked_client)
    key_id = created.json()["id"]

    with respx.mock(assert_all_called=False) as mock:
        mock.get(OPENAI_MODELS).mock(
            return_value=httpx.Response(200, json={"data": [{"id": "m1", "name": "M1"}]})
        )
        models = unlocked_client.get(f"/api/v1/keys/{key_id}/models")

    assert models.status_code == 200
    cache = app.state.model_cache
    assert cache.get(key_id) is not None
    _assert_no_secret(repr(cache.__dict__), where="model cache")

    deleted = unlocked_client.delete(f"/api/v1/keys/{key_id}")
    assert deleted.status_code == 204
    assert cache.get(key_id) is None
