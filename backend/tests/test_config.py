from graderkit.config import Settings


def test_settings_read_from_graderkit_env(monkeypatch, tmp_path):
    monkeypatch.setenv("GRADERKIT_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("GRADERKIT_WORKER_CONCURRENCY", "7")
    monkeypatch.setenv("GRADERKIT_PROVIDER_TIMEOUT_S", "33.5")
    monkeypatch.setenv(
        "GRADERKIT_PROVIDER_BASE_URL_OVERRIDES",
        '{"openai": "https://mock.example/v1"}',
    )

    settings = Settings(_env_file=None)

    assert settings.data_dir == tmp_path
    assert settings.worker_concurrency == 7
    assert settings.provider_timeout_s == 33.5
    assert settings.provider_base_url_overrides == {"openai": "https://mock.example/v1"}
