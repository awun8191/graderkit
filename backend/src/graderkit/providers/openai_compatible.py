from typing import Any

from graderkit.providers.base import (
    Completion,
    CompletionRequest,
    ModelInfo,
    ProviderError,
)
from graderkit.providers.http import request_json
from graderkit.providers.parsing import float_or_none, int_or_none


def _protocol(action: str) -> ProviderError:
    return ProviderError("protocol", f"The provider returned an unexpected {action}.")


def _price_per_million(value: Any) -> float | None:
    price = float_or_none(value)
    return price * 1_000_000 if price is not None else None


class OpenAICompatibleProvider:
    """OpenAI, OpenRouter and Xiaomi use the same chat completions API."""

    def __init__(self, slug: str, base_url: str, timeout_s: float = 120.0) -> None:
        self.slug = slug
        self.base_url = base_url.rstrip("/")
        self.timeout_s = timeout_s

    def _headers(self, api_key: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {api_key}", "Accept": "application/json"}

    async def list_models(self, api_key: str) -> list[ModelInfo]:
        data = await request_json(
            "GET",
            f"{self.base_url}/models",
            headers=self._headers(api_key),
            timeout_s=self.timeout_s,
            action="model list",
        )
        items = data.get("data")
        if not isinstance(items, list):
            raise _protocol("model list")
        models: list[ModelInfo] = []
        for item in items:
            if not isinstance(item, dict):
                raise _protocol("model list")
            model_id = item.get("id")
            if not isinstance(model_id, str) or not model_id:
                raise _protocol("model list")
            name = item.get("name")
            if not isinstance(name, str) or not name:
                name = model_id
            top_provider = item.get("top_provider")
            top_context = (
                top_provider.get("context_length") if isinstance(top_provider, dict) else None
            )
            context_window = int_or_none(
                item.get("context_window") or item.get("context_length") or top_context
            )
            pricing = item.get("pricing") if isinstance(item.get("pricing"), dict) else {}
            models.append(
                ModelInfo(
                    id=model_id,
                    name=name,
                    context_window=context_window,
                    input_price=_price_per_million(pricing.get("prompt")),
                    output_price=_price_per_million(pricing.get("completion")),
                )
            )
        return models

    async def complete(self, api_key: str, request: CompletionRequest) -> Completion:
        headers = self._headers(api_key)
        headers["Content-Type"] = "application/json"
        body: dict[str, Any] = {
            "model": request.model,
            "messages": request.messages,
        }
        if request.temperature is not None:
            body["temperature"] = request.temperature
        if request.max_tokens is not None:
            body["max_tokens"] = request.max_tokens
        data = await request_json(
            "POST",
            f"{self.base_url}/chat/completions",
            headers=headers,
            timeout_s=self.timeout_s,
            action="completion",
            body=body,
        )
        choices = data.get("choices")
        if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
            raise _protocol("completion")
        first = choices[0]
        message = first.get("message")
        if not isinstance(message, dict):
            raise _protocol("completion")
        content = message.get("content")
        if content is not None and not isinstance(content, str):
            raise _protocol("completion")
        usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        finish_reason = first.get("finish_reason")
        return Completion(
            text=content or "",
            input_tokens=int_or_none(usage.get("prompt_tokens")),
            output_tokens=int_or_none(usage.get("completion_tokens")),
            finish_reason=finish_reason if isinstance(finish_reason, str) else None,
        )
