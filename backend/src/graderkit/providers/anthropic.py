from typing import Any

from graderkit.providers.base import (
    Completion,
    CompletionRequest,
    ModelInfo,
    ProviderError,
)
from graderkit.providers.http import request_json
from graderkit.providers.parsing import int_or_none

ANTHROPIC_VERSION = "2023-06-01"


class AnthropicProvider:
    slug = "anthropic"

    def __init__(self, base_url: str, timeout_s: float = 120.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout_s = timeout_s

    def _headers(self, api_key: str, *, json_body: bool = False) -> dict[str, str]:
        headers = {
            "x-api-key": api_key,
            "anthropic-version": ANTHROPIC_VERSION,
            "Accept": "application/json",
        }
        if json_body:
            headers["Content-Type"] = "application/json"
        return headers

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
            raise ProviderError("protocol", "The provider returned an unexpected model list.")
        models: list[ModelInfo] = []
        for item in items:
            if not isinstance(item, dict):
                raise ProviderError("protocol", "The provider returned an unexpected model list.")
            model_id = item.get("id")
            if not isinstance(model_id, str) or not model_id:
                raise ProviderError("protocol", "The provider returned an unexpected model list.")
            name = item.get("display_name")
            if not isinstance(name, str) or not name:
                name = model_id
            context_window = int_or_none(item.get("context_window") or item.get("max_input_tokens"))
            models.append(ModelInfo(id=model_id, name=name, context_window=context_window))
        return models

    async def complete(self, api_key: str, request: CompletionRequest) -> Completion:
        system_parts: list[str] = []
        messages: list[dict[str, str]] = []
        for message in request.messages:
            role = message.get("role", "user")
            content = message.get("content", "")
            if role == "system":
                system_parts.append(content)
            else:
                messages.append(
                    {"role": "assistant" if role == "assistant" else "user", "content": content}
                )
        body: dict[str, Any] = {
            "model": request.model,
            "messages": messages,
            "max_tokens": request.max_tokens if request.max_tokens is not None else 1024,
        }
        if system_parts:
            body["system"] = "\n\n".join(system_parts)
        if request.temperature is not None:
            body["temperature"] = request.temperature
        data = await request_json(
            "POST",
            f"{self.base_url}/messages",
            headers=self._headers(api_key, json_body=True),
            timeout_s=self.timeout_s,
            action="completion",
            body=body,
        )
        blocks = data.get("content")
        if not isinstance(blocks, list):
            raise ProviderError("protocol", "The provider returned an unexpected completion.")
        text = "".join(
            block["text"]
            for block in blocks
            if isinstance(block, dict)
            and block.get("type") == "text"
            and isinstance(block.get("text"), str)
        )
        usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        stop_reason = data.get("stop_reason")
        return Completion(
            text=text,
            input_tokens=int_or_none(usage.get("input_tokens")),
            output_tokens=int_or_none(usage.get("output_tokens")),
            finish_reason=stop_reason if isinstance(stop_reason, str) else None,
        )
