import httpx
import pytest
import respx

from graderkit.providers import retry as retry_module
from graderkit.providers.base import (
    Completion,
    CompletionRequest,
    ModelInfo,
    ProviderError,
)
from graderkit.providers.catalog import provider_specs
from graderkit.providers.registry import build_providers

KEY = "sk-provider-secret"
MESSAGES = [
    {"role": "system", "content": "You are a judge."},
    {"role": "user", "content": "Score this."},
]
REQUEST = CompletionRequest(
    model="test-model",
    messages=MESSAGES,
    temperature=0.2,
    max_tokens=64,
)


@pytest.fixture(scope="module")
def providers():
    return build_providers(provider_specs(), timeout_s=5.0)


def test_catalog_defaults_and_overrides():
    by_slug = {spec.slug: spec for spec in provider_specs()}
    assert set(by_slug) == {"openai", "openrouter", "xiaomi", "anthropic", "google"}
    assert by_slug["openai"].base_url == "https://api.openai.com/v1"
    assert by_slug["openrouter"].base_url == "https://openrouter.ai/api/v1"
    assert by_slug["xiaomi"].base_url == "https://api.xiaomimimo.com/v1"
    assert by_slug["anthropic"].base_url == "https://api.anthropic.com/v1"
    assert by_slug["google"].base_url == "https://generativelanguage.googleapis.com/v1beta"
    assert by_slug["openai"].api_style == "openai_compatible"
    assert by_slug["anthropic"].api_style == "anthropic"
    assert by_slug["google"].api_style == "gemini"

    overridden = {
        spec.slug: spec for spec in provider_specs({"openai": "https://mock.example/v1/"})
    }
    assert overridden["openai"].base_url == "https://mock.example/v1"
    assert overridden["anthropic"].base_url == "https://api.anthropic.com/v1"


async def test_base_url_override_is_used():
    providers = build_providers(
        provider_specs({"openai": "https://mock.example/v1"}),
        timeout_s=5.0,
    )
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://mock.example/v1/models").mock(
            return_value=httpx.Response(200, json={"data": [{"id": "m"}]})
        )
        models = await providers["openai"].list_models(KEY)
    assert [model.id for model in models] == ["m"]


@pytest.mark.parametrize(
    ("slug", "base_url"),
    [
        ("openai", "https://api.openai.com/v1"),
        ("openrouter", "https://openrouter.ai/api/v1"),
        ("xiaomi", "https://api.xiaomimimo.com/v1"),
    ],
)
async def test_openai_compatible_list_models(providers, slug, base_url):
    payload = {
        "data": [
            {
                "id": "model-1",
                "name": "Model One",
                "context_length": 128000,
                "pricing": {"prompt": "0.000001", "completion": "0.000002"},
            },
            {"id": "model-2"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get(f"{base_url}/models").mock(return_value=httpx.Response(200, json=payload))
        models = await providers[slug].list_models(KEY)

    assert route.call_count == 1
    assert route.calls[0].request.headers["authorization"] == f"Bearer {KEY}"
    assert models == [
        ModelInfo(
            id="model-1",
            name="Model One",
            context_window=128000,
            input_price=1.0,
            output_price=2.0,
        ),
        ModelInfo(id="model-2", name="model-2"),
    ]


async def test_anthropic_list_models(providers):
    payload = {
        "data": [
            {
                "id": "claude-test",
                "display_name": "Claude Test",
                "context_window": 200000,
            },
            {"id": "claude-other"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.anthropic.com/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["anthropic"].list_models(KEY)

    request = route.calls[0].request
    assert request.headers["x-api-key"] == KEY
    assert request.headers["anthropic-version"] == "2023-06-01"
    assert models == [
        ModelInfo(id="claude-test", name="Claude Test", context_window=200000),
        ModelInfo(id="claude-other", name="claude-other"),
    ]


async def test_google_list_models(providers):
    payload = {
        "models": [
            {
                "name": "models/gemini-2.5-flash",
                "displayName": "Gemini 2.5 Flash",
                "inputTokenLimit": 1048576,
            },
            {"name": "models/gemini-2.5-pro"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["google"].list_models(KEY)

    request = route.calls[0].request
    assert request.headers["x-goog-api-key"] == KEY
    assert models == [
        ModelInfo(
            id="gemini-2.5-flash",
            name="Gemini 2.5 Flash",
            context_window=1048576,
        ),
        ModelInfo(id="gemini-2.5-pro", name="gemini-2.5-pro"),
    ]


@pytest.mark.parametrize(
    ("slug", "base_url"),
    [
        ("openai", "https://api.openai.com/v1"),
        ("openrouter", "https://openrouter.ai/api/v1"),
        ("xiaomi", "https://api.xiaomimimo.com/v1"),
    ],
)
async def test_openai_compatible_complete(providers, slug, base_url):
    payload = {
        "choices": [{"message": {"content": "verdict"}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 10, "completion_tokens": 5},
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.post(f"{base_url}/chat/completions").mock(
            return_value=httpx.Response(200, json=payload)
        )
        completion = await providers[slug].complete(KEY, REQUEST)

    request = route.calls[0].request
    assert request.headers["authorization"] == f"Bearer {KEY}"
    body = httpx.Response(200, content=request.content).json()
    assert body["model"] == "test-model"
    assert body["messages"] == MESSAGES
    assert body["temperature"] == 0.2
    assert body["max_tokens"] == 64
    assert completion == Completion(
        text="verdict",
        input_tokens=10,
        output_tokens=5,
        finish_reason="stop",
    )


async def test_anthropic_complete(providers):
    payload = {
        "content": [
            {"type": "text", "text": "hello "},
            {"type": "thinking", "thinking": "ignored"},
            {"type": "text", "text": "world"},
        ],
        "usage": {"input_tokens": 12, "output_tokens": 3},
        "stop_reason": "end_turn",
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.post("https://api.anthropic.com/v1/messages").mock(
            return_value=httpx.Response(200, json=payload)
        )
        completion = await providers["anthropic"].complete(
            KEY,
            CompletionRequest(
                model="claude-test",
                messages=MESSAGES,
                temperature=0.3,
                max_tokens=128,
            ),
        )

    request = route.calls[0].request
    assert request.headers["x-api-key"] == KEY
    assert request.headers["anthropic-version"] == "2023-06-01"
    body = httpx.Response(200, content=request.content).json()
    assert body["model"] == "claude-test"
    assert body["system"] == "You are a judge."
    assert body["messages"] == [{"role": "user", "content": "Score this."}]
    assert body["max_tokens"] == 128
    assert body["temperature"] == 0.3
    assert completion == Completion(
        text="hello world",
        input_tokens=12,
        output_tokens=3,
        finish_reason="end_turn",
    )


async def test_anthropic_complete_defaults_max_tokens(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.post("https://api.anthropic.com/v1/messages").mock(
            return_value=httpx.Response(
                200,
                json={"content": [{"type": "text", "text": "ok"}]},
            )
        )
        await providers["anthropic"].complete(
            KEY,
            CompletionRequest(model="claude-test", messages=MESSAGES, temperature=None),
        )
    body = httpx.Response(200, content=route.calls[0].request.content).json()
    assert body["max_tokens"] == 1024
    assert "temperature" not in body


async def test_google_complete(providers):
    payload = {
        "candidates": [
            {
                "content": {"parts": [{"text": "Hi "}, {"text": "there"}]},
                "finishReason": "STOP",
            }
        ],
        "usageMetadata": {"promptTokenCount": 8, "candidatesTokenCount": 4},
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.post(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
        ).mock(return_value=httpx.Response(200, json=payload))
        completion = await providers["google"].complete(
            KEY,
            CompletionRequest(
                model="models/gemini-2.5-flash",
                messages=[
                    {"role": "system", "content": "You are a judge."},
                    {"role": "user", "content": "Score this."},
                    {"role": "assistant", "content": "Sure."},
                ],
                temperature=0.1,
                max_tokens=256,
            ),
        )

    request = route.calls[0].request
    assert request.headers["x-goog-api-key"] == KEY
    body = httpx.Response(200, content=request.content).json()
    assert body["systemInstruction"] == {"parts": [{"text": "You are a judge."}]}
    assert body["contents"] == [
        {"role": "user", "parts": [{"text": "Score this."}]},
        {"role": "model", "parts": [{"text": "Sure."}]},
    ]
    assert body["generationConfig"] == {"temperature": 0.1, "maxOutputTokens": 256}
    assert completion == Completion(
        text="Hi there",
        input_tokens=8,
        output_tokens=4,
        finish_reason="STOP",
    )


@pytest.mark.parametrize(
    ("status", "kind", "retryable"),
    [
        (400, "invalid_request", False),
        (404, "invalid_request", False),
        (401, "auth", False),
        (403, "auth", False),
        (429, "rate_limit", True),
        (500, "unavailable", True),
        (503, "unavailable", True),
    ],
)
async def test_error_mapping(providers, monkeypatch, status, kind, retryable):
    async def fake_sleep(_seconds: float) -> None:
        return None

    monkeypatch.setattr(retry_module, "_sleep", fake_sleep)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            return_value=httpx.Response(status, headers={"Retry-After": "0"})
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].list_models(KEY)

    error = exc_info.value
    assert error.kind == kind
    assert error.retryable is retryable
    assert error.message == (f"The provider returned HTTP {status} for the model list.")
    assert KEY not in str(error)
    assert route.call_count == (3 if retryable else 1)


async def test_retry_after_is_honored_and_capped(providers, monkeypatch):
    delays: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        delays.append(seconds)

    monkeypatch.setattr(retry_module, "_sleep", fake_sleep)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            side_effect=[
                httpx.Response(429, headers={"Retry-After": "120"}),
                httpx.Response(200, json={"data": [{"id": "m"}]}),
            ]
        )
        models = await providers["openai"].list_models(KEY)

    assert route.call_count == 2
    assert delays == [60.0]
    assert [model.id for model in models] == ["m"]


async def test_default_backoff_is_jittered_one_two_four(providers, monkeypatch):
    delays: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        delays.append(seconds)

    monkeypatch.setattr(retry_module, "_sleep", fake_sleep)
    monkeypatch.setattr(retry_module.random, "uniform", lambda low, high: high)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            side_effect=[
                httpx.Response(503),
                httpx.Response(503),
                httpx.Response(200, json={"data": []}),
            ]
        )
        assert await providers["openai"].list_models(KEY) == []

    assert route.call_count == 3
    assert delays == [1.0, 2.0]
    assert retry_module.RETRY_DELAYS == (1.0, 2.0, 4.0)


async def test_retry_stops_at_three_attempts(providers, monkeypatch):
    delays: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        delays.append(seconds)

    monkeypatch.setattr(retry_module, "_sleep", fake_sleep)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(return_value=httpx.Response(500))
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].list_models(KEY)

    assert exc_info.value.kind == "unavailable"
    assert route.call_count == 3
    assert len(delays) == 2


async def test_network_timeout_maps_to_retryable_unavailable(providers, monkeypatch):
    async def fake_sleep(_seconds: float) -> None:
        return None

    monkeypatch.setattr(retry_module, "_sleep", fake_sleep)
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            side_effect=httpx.ConnectTimeout("timed out")
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].list_models(KEY)

    assert exc_info.value.kind == "unavailable"
    assert exc_info.value.retryable is True
    assert route.call_count == 3


async def test_invalid_json_and_shape_are_protocol(providers):
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.openai.com/v1/models").mock(
            return_value=httpx.Response(200, content=b"not json")
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].list_models(KEY)
    assert exc_info.value.kind == "protocol"
    assert exc_info.value.retryable is False

    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.openai.com/v1/models").mock(
            return_value=httpx.Response(200, json={"wrong": []})
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].list_models(KEY)
    assert exc_info.value.kind == "protocol"

    with respx.mock(assert_all_called=False) as mock:
        mock.post("https://api.openai.com/v1/chat/completions").mock(
            return_value=httpx.Response(200, json={"choices": []})
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["openai"].complete(KEY, REQUEST)
    assert exc_info.value.kind == "protocol"
