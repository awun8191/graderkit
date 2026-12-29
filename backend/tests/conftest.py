import pytest
from fastapi.testclient import TestClient

from graderkit.config import Settings
from graderkit.main import create_app
from graderkit.models import Base

PASSPHRASE = "correct horse battery staple"
API_KEY = "sk-test-secret-value-4f2a"

MOCK_BASE_URLS = {
    "openai": "https://mock.openai.test/v1",
    "openrouter": "https://mock.openrouter.test/api/v1",
    "xiaomi": "https://mock.xiaomi.test/v1",
    "anthropic": "https://mock.anthropic.test/v1",
    "google": "https://mock.google.test/v1beta",
}


@pytest.fixture
def settings(tmp_path):
    return Settings(
        _env_file=None,
        data_dir=tmp_path,
        provider_base_url_overrides=MOCK_BASE_URLS,
    )


@pytest.fixture
def app(settings):
    application = create_app(settings)
    Base.metadata.create_all(application.state.engine)
    yield application
    application.state.engine.dispose()


@pytest.fixture
def client(app):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def unlocked_client(client):
    response = client.post("/api/v1/vault/setup", json={"passphrase": PASSPHRASE})
    assert response.status_code == 201
    return client
