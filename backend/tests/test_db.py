from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Annotated

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from graderkit.api.deps import get_session
from graderkit.config import Settings
from graderkit.db import build_engine
from graderkit.errors import Conflict
from graderkit.models import ApiKey


def test_sqlite_pragmas(tmp_path):
    engine = build_engine(Settings(_env_file=None, data_dir=tmp_path))
    with engine.connect() as connection:
        assert connection.execute(text("PRAGMA journal_mode")).scalar() == "wal"
        assert connection.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert connection.execute(text("PRAGMA busy_timeout")).scalar() == 5000
    engine.dispose()


class FakeSession:
    def __init__(self) -> None:
        self.rolled_back = False
        self.closed = False

    def rollback(self) -> None:
        self.rolled_back = True

    def close(self) -> None:
        self.closed = True


def _fake_request(session: FakeSession) -> SimpleNamespace:
    return SimpleNamespace(
        app=SimpleNamespace(state=SimpleNamespace(session_factory=lambda: session))
    )


def test_session_dependency_rolls_back_and_closes_on_error():
    fake = FakeSession()
    generator = get_session(_fake_request(fake))
    assert next(generator) is fake

    with pytest.raises(RuntimeError):
        generator.throw(RuntimeError("boom"))

    assert fake.rolled_back is True
    assert fake.closed is True


def test_session_dependency_closes_without_rollback_on_success():
    fake = FakeSession()
    generator = get_session(_fake_request(fake))
    assert next(generator) is fake
    generator.close()

    assert fake.rolled_back is False
    assert fake.closed is True


def test_failed_service_call_rolls_back(app):
    @app.post("/api/v1/_fail")
    def fail(session: Annotated[Session, Depends(get_session)]):
        session.add(
            ApiKey(
                provider="openai",
                label="x",
                hint="1234",
                ciphertext=b"x",
                nonce=b"0" * 12,
                created_at=datetime.now(UTC),
            )
        )
        session.flush()
        raise Conflict("The request conflicts.")

    with TestClient(app) as client:
        response = client.post("/api/v1/_fail")
        assert response.status_code == 409

    with Session(app.state.engine) as session:
        count = session.scalar(select(func.count()).select_from(ApiKey))
        assert count == 0
