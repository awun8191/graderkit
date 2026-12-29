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


async def test_openai_filters_non_chat_models_and_sorts(providers):
    payload = {
        "data": [
            {"id": "gpt-4o-mini"},
            {"id": "text-embedding-3-small"},
            {"id": "tts-1"},
            {"id": "gpt-4o-mini-tts"},
            {"id": "whisper-1"},
            {"id": "gpt-4o-transcribe"},
            {"id": "dall-e-3"},
            {"id": "gpt-image-1"},
            {"id": "omni-moderation-latest"},
            {"id": "gpt-live-1.1"},
            {"id": "gpt-live-1.2"},
            {"id": "gpt-5.3-codex"},
            {"id": "gpt-audio-1.5"},
            {"id": "gpt-4o"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.openai.com/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["openai"].list_models(KEY)

    assert [model.id for model in models] == [
        "gpt-4o",
        "gpt-4o-mini",
        "gpt-audio-1.5",
    ]


async def test_openai_models_follow_pagination(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "data": [{"id": "gpt-z"}, {"id": "tts-1"}],
                        "has_more": True,
                        "last_id": "gpt-z",
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "data": [{"id": "gpt-a"}],
                        "has_more": False,
                        "last_id": "gpt-a",
                    },
                ),
            ]
        )
        models = await providers["openai"].list_models(KEY)

    assert route.call_count == 2
    assert "after" not in route.calls[0].request.url.params
    assert route.calls[1].request.url.params["after"] == "gpt-z"
    assert [model.id for model in models] == ["gpt-a", "gpt-z"]


async def test_openai_pagination_falls_back_to_last_item_id(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.openai.com/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={"data": [{"id": "gpt-b"}], "has_more": True, "last_id": None},
                ),
                httpx.Response(
                    200,
                    json={"data": [{"id": "gpt-a"}], "has_more": False},
                ),
            ]
        )
        models = await providers["openai"].list_models(KEY)

    assert route.call_count == 2
    assert route.calls[1].request.url.params["after"] == "gpt-b"
    assert [model.id for model in models] == ["gpt-a", "gpt-b"]


async def test_openrouter_filters_chat_models_from_capability_fields(providers):
    payload = {
        "data": [
            {
                "id": "openai/gpt-4o",
                "name": "GPT-4o",
                "context_length": 128000,
                "architecture": {
                    "modality": "text+image->text",
                    "output_modalities": ["text"],
                },
                "endpoints": ["/api/v1/chat/completions"],
                "pricing": {"prompt": "0.0000025", "completion": "0.00001"},
            },
            {
                "id": "cohere/embed-v3",
                "name": "Embed V3",
                "architecture": {"output_modalities": ["embeddings"]},
                "endpoints": ["/api/v1/embeddings"],
            },
            {
                "id": "speechify/simba",
                "name": "Simba",
                "architecture": {"modality": "text->speech", "output_modalities": ["speech"]},
                "endpoints": ["/api/v1/audio/speech"],
            },
            {
                "id": "openai/gpt-image-1",
                "name": "GPT Image",
                "architecture": {"modality": "text->image", "output_modalities": ["image"]},
                "endpoints": ["/api/v1/images"],
            },
            {
                "id": "acme/responses-only",
                "name": "Responses Only",
                "architecture": {"output_modalities": ["text"]},
                "endpoints": ["/api/v1/responses"],
            },
            {
                "id": "acme/legacy-chat",
                "name": "Legacy Chat",
                "architecture": {"output_modalities": ["text"]},
            },
            {"id": "acme/mystery-embed", "name": "Mystery Embed"},
            {
                "id": "acme/audio-chat",
                "name": "Audio Chat",
                "architecture": {"output_modalities": ["text"]},
                "endpoints": ["/api/v1/chat/completions"],
            },
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://openrouter.ai/api/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["openrouter"].list_models(KEY)

    assert [model.id for model in models] == [
        "acme/audio-chat",
        "acme/legacy-chat",
        "openai/gpt-4o",
    ]
    gpt4o = models[2]
    assert gpt4o.context_window == 128000
    assert gpt4o.input_price == 2.5
    assert gpt4o.output_price == 10.0


async def test_openrouter_keeps_chat_endpoint_models_but_drops_media_families(providers):
    chat_media_payload = {
        "architecture": {
            "modality": "text+image->text+image",
            "output_modalities": ["text", "image"],
        },
        "endpoints": ["/api/v1/chat/completions", "/api/v1/images"],
    }
    audio_chat_payload = {
        "architecture": {
            "modality": "text+audio->text+audio",
            "output_modalities": ["text", "audio"],
        },
        "endpoints": ["/api/v1/chat/completions"],
    }
    payload = {
        "data": [
            {"id": "openai/gpt-audio", **audio_chat_payload},
            {"id": "openai/gpt-audio-mini", **audio_chat_payload},
            {
                "id": "openrouter/auto",
                "architecture": {
                    "modality": "text+image+file+audio+video->text+image",
                    "output_modalities": ["text", "image"],
                },
                "endpoints": ["/api/v1/chat/completions"],
            },
            {
                "id": "openrouter/auto-code",
                "architecture": {
                    "modality": "text+image+file+audio+video->text+image",
                    "output_modalities": ["text", "image"],
                },
                "endpoints": ["/api/v1/chat/completions"],
            },
            {"id": "google/lyria-3-clip-preview", **audio_chat_payload},
            {"id": "google/lyria-3-pro-preview", **audio_chat_payload},
            {"id": "google/lyria-4", **audio_chat_payload},
            {"id": "google/gemini-2.5-flash-image", **chat_media_payload},
            {"id": "google/gemini-3-pro-image", **chat_media_payload},
            {"id": "google/gemini-3.1-flash-image", **chat_media_payload},
            {"id": "google/gemini-3.1-flash-lite-image", **chat_media_payload},
            {
                "id": "google/gemini-nano-banana-2.1",
                "architecture": {
                    "modality": "text+image->text+image",
                    "output_modalities": ["text", "image"],
                },
                "endpoints": ["/api/v1/chat/completions", "/api/v1/images"],
            },
            {
                "id": "google/gemini-nano-banana-3",
                "architecture": {
                    "modality": "text+image->text+image",
                    "output_modalities": ["text", "image"],
                },
                "endpoints": ["/api/v1/chat/completions", "/api/v1/images"],
            },
            {"id": "openai/gpt-5.4-image-2", **chat_media_payload},
            {
                "id": "google/gemini-omni-1.1-flash",
                "architecture": {
                    "modality": "text+image+video->text+video",
                    "output_modalities": ["text", "video"],
                },
                "endpoints": ["/api/v1/chat/completions", "/api/v1/videos"],
            },
            {
                "id": "google/gemini-omni-1.2-flash",
                "architecture": {
                    "modality": "text+image+video->text+video",
                    "output_modalities": ["text", "video"],
                },
                "endpoints": ["/api/v1/chat/completions", "/api/v1/videos"],
            },
            {
                "id": "acme/audio-chat",
                "architecture": {
                    "modality": "text+audio->text+audio",
                    "output_modalities": ["text", "audio"],
                },
            },
            {
                "id": "qwen/qwen3.8-omni-flash",
                "architecture": {
                    "modality": "text+image+audio->text",
                    "output_modalities": ["text"],
                },
                "endpoints": ["/api/v1/chat/completions"],
            },
            {
                "id": "acme/supported-chat",
                "supported_parameters": ["max_tokens", "temperature"],
            },
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://openrouter.ai/api/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["openrouter"].list_models(KEY)

    assert [model.id for model in models] == [
        "acme/audio-chat",
        "acme/supported-chat",
        "openai/gpt-audio",
        "openai/gpt-audio-mini",
        "openrouter/auto",
        "openrouter/auto-code",
        "qwen/qwen3.8-omni-flash",
    ]


async def test_openrouter_models_follow_total_count_pagination(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://openrouter.ai/api/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "data": [
                            {
                                "id": "openai/gpt-b",
                                "name": "GPT B",
                                "architecture": {"output_modalities": ["text"]},
                            }
                        ],
                        "total_count": 2,
                        "links": {"next": "/api/v1/models?offset=1&limit=1"},
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "data": [
                            {
                                "id": "openai/gpt-a",
                                "name": "GPT A",
                                "architecture": {"output_modalities": ["text"]},
                            }
                        ],
                        "total_count": 2,
                        "links": {},
                    },
                ),
            ]
        )
        models = await providers["openrouter"].list_models(KEY)

    assert route.call_count == 2
    assert "offset" not in route.calls[0].request.url.params
    assert route.calls[1].request.url.params["offset"] == "1"
    assert route.calls[1].request.url.params["limit"] == "1"
    assert [model.id for model in models] == ["openai/gpt-a", "openai/gpt-b"]


async def test_openrouter_follows_links_next_without_total_count(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://openrouter.ai/api/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "data": [
                            {
                                "id": "openai/gpt-b",
                                "architecture": {"output_modalities": ["text"]},
                            }
                        ],
                        "links": {"next": "/api/v1/models?offset=1&limit=1"},
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "data": [
                            {
                                "id": "openai/gpt-a",
                                "architecture": {"output_modalities": ["text"]},
                            }
                        ],
                        "links": {},
                    },
                ),
            ]
        )
        models = await providers["openrouter"].list_models(KEY)

    assert route.call_count == 2
    assert "offset" not in route.calls[0].request.url.params
    assert route.calls[1].request.url.params["offset"] == "1"
    assert route.calls[1].request.url.params["limit"] == "1"
    assert [model.id for model in models] == ["openai/gpt-a", "openai/gpt-b"]


async def test_xiaomi_filters_audio_models_and_sorts(providers):
    payload = {
        "object": "list",
        "data": [
            {"id": "mimo-v2.6-pro", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.5-asr", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.5-tts", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.5-tts-voiceclone", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.5-tts-voicedesign", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.6-flash", "object": "model", "owned_by": "xiaomi"},
            {"id": "mimo-v2.6-pro-ultraspeed", "object": "model", "owned_by": "xiaomi"},
        ],
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.xiaomimimo.com/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["xiaomi"].list_models(KEY)

    assert [model.id for model in models] == [
        "mimo-v2.6-flash",
        "mimo-v2.6-pro",
        "mimo-v2.6-pro-ultraspeed",
    ]


async def test_google_repeated_page_token_is_protocol(providers):
    page = {
        "models": [
            {
                "name": "models/gemini-2.5-flash",
                "supportedGenerationMethods": ["generateContent"],
            }
        ],
        "nextPageToken": "same-token",
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            side_effect=[
                httpx.Response(200, json=page),
                httpx.Response(200, json=page),
            ]
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["google"].list_models(KEY)

    assert exc_info.value.kind == "protocol"
    assert route.call_count == 2


async def test_anthropic_repeated_cursor_is_protocol(providers):
    page = {
        "data": [{"id": "claude-a"}],
        "has_more": True,
        "last_id": "same-cursor",
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.anthropic.com/v1/models").mock(
            side_effect=[
                httpx.Response(200, json=page),
                httpx.Response(200, json=page),
            ]
        )
        with pytest.raises(ProviderError) as exc_info:
            await providers["anthropic"].list_models(KEY)

    assert exc_info.value.kind == "protocol"
    assert route.call_count == 2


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
    assert request.url.params["limit"] == "1000"
    assert "after_id" not in request.url.params
    assert models == [
        ModelInfo(id="claude-other", name="claude-other"),
        ModelInfo(id="claude-test", name="Claude Test", context_window=200000),
    ]


async def test_anthropic_list_models_paginates(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.anthropic.com/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "data": [
                            {
                                "id": "claude-a",
                                "display_name": "Claude A",
                                "max_input_tokens": 200000,
                            }
                        ],
                        "has_more": True,
                        "first_id": "claude-a",
                        "last_id": "claude-a",
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "data": [{"id": "claude-b", "display_name": "Claude B"}],
                        "has_more": False,
                        "first_id": "claude-b",
                        "last_id": "claude-b",
                    },
                ),
            ]
        )
        models = await providers["anthropic"].list_models(KEY)

    assert route.call_count == 2
    first_params = route.calls[0].request.url.params
    second_params = route.calls[1].request.url.params
    assert first_params["limit"] == "1000"
    assert "after_id" not in first_params
    assert second_params["limit"] == "1000"
    assert second_params["after_id"] == "claude-a"
    assert models == [
        ModelInfo(id="claude-a", name="Claude A", context_window=200000),
        ModelInfo(id="claude-b", name="Claude B"),
    ]


async def test_anthropic_pagination_uses_last_item_when_last_id_is_missing(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://api.anthropic.com/v1/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "data": [{"id": "claude-a"}],
                        "has_more": True,
                        "last_id": None,
                    },
                ),
                httpx.Response(
                    200,
                    json={"data": [{"id": "claude-b"}], "has_more": False},
                ),
            ]
        )
        models = await providers["anthropic"].list_models(KEY)

    assert route.call_count == 2
    assert route.calls[1].request.url.params["after_id"] == "claude-a"
    assert [model.id for model in models] == ["claude-a", "claude-b"]


async def test_google_list_models(providers):
    payload = {
        "models": [
            {
                "name": "models/gemini-2.5-flash",
                "displayName": "Gemini 2.5 Flash",
                "inputTokenLimit": 1048576,
                "supportedGenerationMethods": ["generateContent", "countTokens"],
            },
            {
                "name": "models/gemini-2.5-pro",
                "supportedGenerationMethods": ["generateContent"],
            },
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["google"].list_models(KEY)

    request = route.calls[0].request
    assert request.headers["x-goog-api-key"] == KEY
    assert request.url.params["pageSize"] == "1000"
    assert "pageToken" not in request.url.params
    assert models == [
        ModelInfo(
            id="gemini-2.5-flash",
            name="Gemini 2.5 Flash",
            context_window=1048576,
        ),
        ModelInfo(id="gemini-2.5-pro", name="gemini-2.5-pro"),
    ]


async def test_google_list_models_paginates_and_filters_to_generate_content(providers):
    with respx.mock(assert_all_called=False) as mock:
        route = mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "models": [
                            {
                                "name": "models/gemini-2.5-flash",
                                "displayName": "Gemini 2.5 Flash",
                                "inputTokenLimit": 1048576,
                                "supportedGenerationMethods": ["generateContent", "countTokens"],
                            },
                            {
                                "name": "models/text-embedding-004",
                                "displayName": "Text Embedding 004",
                                "supportedGenerationMethods": ["embedContent"],
                            },
                            {
                                "name": "models/imagen-3",
                                "supportedGenerationMethods": ["predict"],
                            },
                        ],
                        "nextPageToken": "page-2",
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "models": [
                            {
                                "name": "models/gemini-2.5-flash-lite",
                                "displayName": "Gemini 2.5 Flash Lite",
                                "inputTokenLimit": 1048576,
                                "supportedGenerationMethods": ["generateContent"],
                            }
                        ]
                    },
                ),
            ]
        )
        models = await providers["google"].list_models(KEY)

    assert route.call_count == 2
    first_params = route.calls[0].request.url.params
    second_params = route.calls[1].request.url.params
    assert first_params["pageSize"] == "1000"
    assert "pageToken" not in first_params
    assert second_params["pageSize"] == "1000"
    assert second_params["pageToken"] == "page-2"
    assert [model.id for model in models] == [
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
    ]


async def test_google_filters_generate_content_media_audio_and_live_models(providers):
    payload = {
        "models": [
            {
                "name": "models/gemini-3.8-flash",
                "displayName": "Gemini 3.8 Flash",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-3.8-flash-tts",
                "displayName": "Gemini 3.8 Flash TTS",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-nano-banana-3",
                "displayName": "Nano Banana 3",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/lyria-4",
                "displayName": "Lyria 4",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-transcribe-1",
                "displayName": "Gemini Transcribe 1",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-3.8-live",
                "displayName": "Gemini 3.8 Live",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-2.5-flash-image",
                "displayName": "Gemini 2.5 Flash Image",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-3.8-flash-lite",
                "displayName": "Gemini 3.8 Flash-Lite TTS",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-omni-1.1-flash",
                "displayName": "Gemini Omni 1.1 Flash",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-omni-1.2-flash",
                "displayName": "Gemini Omni 1.2 Flash",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-2.5-flash",
                "displayName": "Gemini 2.5 Flash",
                "supportedGenerationMethods": ["generateContent"],
            },
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["google"].list_models(KEY)

    assert [model.id for model in models] == ["gemini-2.5-flash", "gemini-3.8-flash"]


async def test_anthropic_sorts_and_dedupes_models(providers):
    payload = {
        "data": [
            {"id": "claude-z"},
            {"id": "claude-a"},
            {"id": "claude-z", "display_name": "Duplicate"},
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.anthropic.com/v1/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["anthropic"].list_models(KEY)

    assert [model.id for model in models] == ["claude-a", "claude-z"]


async def test_google_sorts_and_dedupes_models(providers):
    payload = {
        "models": [
            {
                "name": "models/gemini-z",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-a",
                "supportedGenerationMethods": ["generateContent"],
            },
            {
                "name": "models/gemini-z",
                "displayName": "Duplicate",
                "supportedGenerationMethods": ["generateContent"],
            },
        ]
    }
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://generativelanguage.googleapis.com/v1beta/models").mock(
            return_value=httpx.Response(200, json=payload)
        )
        models = await providers["google"].list_models(KEY)

    assert [model.id for model in models] == ["gemini-a", "gemini-z"]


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


async def test_huge_json_number_does_not_crash(providers):
    raw = (
        b'{"data":[{"id":"gpt-a","context_length":1e400,'
        b'"pricing":{"prompt":1e400,"completion":"0"}}]}'
    )
    with respx.mock(assert_all_called=False) as mock:
        mock.get("https://api.openai.com/v1/models").mock(
            return_value=httpx.Response(
                200,
                content=raw,
                headers={"content-type": "application/json"},
            )
        )
        models = await providers["openai"].list_models(KEY)

    assert models == [
        ModelInfo(
            id="gpt-a",
            name="gpt-a",
            context_window=None,
            input_price=None,
            output_price=0.0,
        )
    ]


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
