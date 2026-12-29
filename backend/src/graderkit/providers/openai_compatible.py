from typing import Any
from urllib.parse import parse_qsl, urlsplit

from graderkit.providers.base import (
    Completion,
    CompletionRequest,
    ModelInfo,
    ProviderError,
)
from graderkit.providers.http import request_json
from graderkit.providers.normalize import (
    is_non_chat_model_id,
    is_non_chat_openai_model_id,
    sort_models,
)
from graderkit.providers.parsing import float_or_none, int_or_none

OPENROUTER_CHAT_ENDPOINT = "/api/v1/chat/completions"
OPENROUTER_PAGE_LIMIT = 1000
_OPENROUTER_CHAT_PARAMETERS = frozenset(
    {
        "max_tokens",
        "max_completion_tokens",
        "temperature",
        "top_p",
        "tools",
        "tool_choice",
        "response_format",
        "stop",
        "messages",
    }
)


def _protocol(action: str) -> ProviderError:
    return ProviderError("protocol", f"The provider returned an unexpected {action}.")


def _price_per_million(value: Any) -> float | None:
    price = float_or_none(value)
    if price is None or price < 0:
        return None
    return price * 1_000_000


def _is_openrouter_chat_model(item: dict[str, Any], model_id: str) -> bool:
    if is_non_chat_model_id(model_id):
        return False

    endpoints = item.get("endpoints")
    if isinstance(endpoints, list) and endpoints:
        return any(
            isinstance(endpoint, str)
            and endpoint.strip().rstrip("/").lower() == OPENROUTER_CHAT_ENDPOINT
            for endpoint in endpoints
        )

    has_output_info = False
    architecture = item.get("architecture")
    if isinstance(architecture, dict):
        outputs = architecture.get("output_modalities")
        if isinstance(outputs, list):
            output_values = {
                value.strip().lower()
                for value in outputs
                if isinstance(value, str) and value.strip()
            }
            if output_values:
                has_output_info = True
                if "text" not in output_values:
                    return False
        modality = architecture.get("modality")
        if isinstance(modality, str) and "->" in modality:
            output_part = modality.split("->", 1)[1]
            output_tokens = {
                token.strip().lower() for token in output_part.split("+") if token.strip()
            }
            if output_tokens:
                has_output_info = True
                if "text" not in output_tokens:
                    return False
    if has_output_info:
        return True

    supported_parameters = item.get("supported_parameters")
    if isinstance(supported_parameters, list):
        supported = {
            value.strip().lower()
            for value in supported_parameters
            if isinstance(value, str) and value.strip()
        }
        if supported & _OPENROUTER_CHAT_PARAMETERS:
            return True
    return not is_non_chat_model_id(model_id)


class OpenAICompatibleProvider:
    """OpenAI, OpenRouter and Xiaomi use the same chat completions API."""

    def __init__(self, slug: str, base_url: str, timeout_s: float = 120.0) -> None:
        self.slug = slug
        self.base_url = base_url.rstrip("/")
        self.timeout_s = timeout_s

    def _headers(self, api_key: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {api_key}", "Accept": "application/json"}

    async def list_models(self, api_key: str) -> list[ModelInfo]:
        headers = self._headers(api_key)
        raw_items: list[dict[str, Any]] = []
        params: dict[str, Any] | None = None
        seen_cursors: set[str] = set()
        seen_offsets: set[int] = set()
        seen_links: set[str] = set()
        offset = 0
        while True:
            data = await request_json(
                "GET",
                f"{self.base_url}/models",
                headers=headers,
                timeout_s=self.timeout_s,
                action="model list",
                params=params,
            )
            items = data.get("data")
            if not isinstance(items, list):
                raise _protocol("model list")
            for item in items:
                if not isinstance(item, dict):
                    raise _protocol("model list")
                model_id = item.get("id")
                if not isinstance(model_id, str) or not model_id:
                    raise _protocol("model list")
                raw_items.append(item)

            if self.slug == "openai":
                has_more = data.get("has_more")
                if has_more is None or has_more is False:
                    break
                if not isinstance(has_more, bool):
                    raise _protocol("model list")
                cursor = data.get("last_id")
                if not isinstance(cursor, str) or not cursor:
                    last_item = items[-1] if items and isinstance(items[-1], dict) else None
                    cursor = last_item.get("id") if last_item is not None else None
                if not isinstance(cursor, str) or not cursor or cursor in seen_cursors:
                    raise _protocol("model list")
                seen_cursors.add(cursor)
                params = {"after": cursor}
                continue

            if self.slug == "openrouter":
                offset += len(items)
                total_count = data.get("total_count")
                if total_count is not None:
                    if not isinstance(total_count, int) or isinstance(total_count, bool):
                        raise _protocol("model list")
                    if offset < total_count:
                        if not items or offset in seen_offsets:
                            raise _protocol("model list")
                        seen_offsets.add(offset)
                        params = {
                            "offset": offset,
                            "limit": min(OPENROUTER_PAGE_LIMIT, total_count - offset),
                        }
                        continue
                    break
                links = data.get("links")
                next_link = links.get("next") if isinstance(links, dict) else None
                if next_link is not None:
                    if not isinstance(next_link, str) or not next_link or next_link in seen_links:
                        raise _protocol("model list")
                    seen_links.add(next_link)
                    next_params = dict(parse_qsl(urlsplit(next_link).query, keep_blank_values=True))
                    next_offset = int_or_none(next_params.get("offset"))
                    if not next_params or next_offset is None or next_offset < offset:
                        raise _protocol("model list")
                    params = next_params
                    continue
            break

        models: list[ModelInfo] = []
        for item in raw_items:
            model_id = item["id"]
            if self.slug == "openai" and is_non_chat_openai_model_id(model_id):
                continue
            if self.slug == "xiaomi" and is_non_chat_model_id(model_id):
                continue
            if self.slug == "openrouter" and not _is_openrouter_chat_model(item, model_id):
                continue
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
        return sort_models(models)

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
