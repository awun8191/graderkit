from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from graderkit.main import create_app
from graderkit.models import Vault

PASSPHRASE = "correct horse battery staple"


def _assert_problem(response, status: int, title: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["status"] == status
    assert body["title"] == title
    assert "detail" in body
    return body


def test_vault_flow(client, app):
    assert client.get("/api/v1/vault/status").json() == {
        "initialized": False,
        "unlocked": False,
    }

    missing = client.post("/api/v1/vault/unlock", json={"passphrase": PASSPHRASE})
    _assert_problem(missing, 404, "Not found")

    short = client.post("/api/v1/vault/setup", json={"passphrase": "short"})
    body = _assert_problem(short, 422, "Validation failed")
    assert body["errors"] == [
        {"field": "passphrase", "message": "String should have at least 10 characters"}
    ]

    created = client.post("/api/v1/vault/setup", json={"passphrase": PASSPHRASE})
    assert created.status_code == 201
    assert created.json() == {"initialized": True, "unlocked": True}

    with Session(app.state.engine) as session:
        vault = session.get(Vault, 1)
        assert vault is not None
        assert len(vault.kdf_salt) == 16
        assert vault.kdf_params == {"n": 32768, "r": 8, "p": 1}
        assert len(vault.verifier_nonce) == 12
        assert PASSPHRASE.encode() not in vault.verifier_ciphertext

    duplicate = client.post("/api/v1/vault/setup", json={"passphrase": PASSPHRASE})
    _assert_problem(duplicate, 409, "Conflict")

    locked = client.post("/api/v1/vault/lock")
    assert locked.status_code == 200
    assert locked.json() == {"initialized": True, "unlocked": False}
    assert client.get("/api/v1/vault/status").json() == {
        "initialized": True,
        "unlocked": False,
    }

    wrong = client.post("/api/v1/vault/unlock", json={"passphrase": "wrong passphrase"})
    _assert_problem(wrong, 401, "Invalid passphrase")

    unlocked = client.post("/api/v1/vault/unlock", json={"passphrase": PASSPHRASE})
    assert unlocked.status_code == 200
    assert unlocked.json() == {"initialized": True, "unlocked": True}
    assert client.get("/api/v1/vault/status").json() == {
        "initialized": True,
        "unlocked": True,
    }

    relocked = client.post("/api/v1/vault/lock")
    assert relocked.json() == {"initialized": True, "unlocked": False}


def test_vault_lock_without_vault(client):
    response = client.post("/api/v1/vault/lock")
    assert response.status_code == 200
    assert response.json() == {"initialized": False, "unlocked": False}


def test_new_app_process_starts_locked(app, settings):
    with TestClient(app) as first:
        assert first.post("/api/v1/vault/setup", json={"passphrase": PASSPHRASE}).status_code == 201
    second_app = create_app(settings)
    try:
        with TestClient(second_app) as second:
            response = second.get("/api/v1/vault/status")
            assert response.status_code == 200
            assert response.json() == {"initialized": True, "unlocked": False}
    finally:
        second_app.state.engine.dispose()
