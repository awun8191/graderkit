import re
from typing import Any
from urllib.parse import quote

from graderkit.providers.base import (
    Completion,
    CompletionRequest,
    ModelInfo,
    ProviderError,
)
from graderkit.providers.http import request_json
from graderkit.providers.normalize import sort_models
from graderkit.providers.parsing import int_or_none

GOOGLE_PAGE_SIZE = 1000

# Gemini's models.list Model payload has no modality field. We rely on
# supportedGenerationMethods containing generateContent, then use the model
# `name` ID and `displayName` markers for models that also expose generateContent
# but are media, audio, embedding, Live or agent-only products rather than chat.
_GOOGLE_NON_CHAT_PATTERNS = (
    re.compile(r"(?:^|[-_./])tts(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])asr(?:[-_./]|$)"),
    re.compile(r"transcrib(?:e|ing|ed)"),
    re.compile(r"transcription"),
    re.compile(r"(?:^|[-_./])image(?:s)?(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])imagen(?:[-_./]|$)"),
    re.compile(r"nano-banana"),
    re.compile(r"(?:^|[-_./])lyria(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])music(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])veo(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])video(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])live(?:[-_./]|$)"),
    re.compile(r"native-audio"),
    re.compile(r"(?:^|[-_./])audio(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])speech(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])embed(?:ding)?s?(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])robotics(?:[-_./]|$)"),
    re.compile(r"computer-use"),
    re.compile(r"deep-research"),
    re.compile(r"(?:^|[-_./])aqa(?:[-_./]|$)"),
    re.compile(r"antigravity"),
)


def _is_google_chat_model(model_id: str, display_name: str) -> bool:
    normalized = f"{model_id} {display_name}".lower().replace(" ", "-")
    return not any(pattern.search(normalized) for pattern in _GOOGLE_NON_CHAT_PATTERNS)


class GoogleProvider:
    slug = "google"

    def __init__(self, base_url: str, timeout_s: float = 120.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout_s = timeout_s

    def _headers(self, api_key: str, *, json_body: bool = False) -> dict[str, str]:
        headers = {"x-goog-api-key": api_key, "Accept": "application/json"}
        if json_body:
            headers["Content-Type"] = "application/json"
        return headers

    async def list_models(self, api_key: str) -> list[ModelInfo]:
        headers = self._headers(api_key)
        params: dict[str, Any] = {"pageSize": GOOGLE_PAGE_SIZE}
        seen_tokens: set[str] = set()
        models: list[ModelInfo] = []
        while True:
            data = await request_json(
                "GET",
                f"{self.base_url}/models",
                headers=headers,
                timeout_s=self.timeout_s,
                action="model list",
                params=params,
            )
            items = data.get("models")
            if not isinstance(items, list):
                raise ProviderError("protocol", "The provider returned an unexpected model list.")
            for item in items:
                if not isinstance(item, dict):
                    raise ProviderError(
                        "protocol", "The provider returned an unexpected model list."
                    )
                raw_name = item.get("name")
                if not isinstance(raw_name, str) or not raw_name:
                    raise ProviderError(
                        "protocol", "The provider returned an unexpected model list."
                    )
                model_id = raw_name.removeprefix("models/")
                if not model_id:
                    raise ProviderError(
                        "protocol", "The provider returned an unexpected model list."
                    )
                name = item.get("displayName")
                if not isinstance(name, str) or not name:
                    name = model_id
                methods = item.get("supportedGenerationMethods")
                if not isinstance(methods, list) or not any(
                    isinstance(method, str) and method == "generateContent" for method in methods
                ):
                    continue
                if not _is_google_chat_model(model_id, name):
                    continue
                models.append(
                    ModelInfo(
                        id=model_id,
                        name=name,
                        context_window=int_or_none(item.get("inputTokenLimit")),
                    )
                )

            next_token = data.get("nextPageToken")
            if next_token is None or next_token == "":
                break
            if not isinstance(next_token, str) or next_token in seen_tokens:
                raise ProviderError("protocol", "The provider returned an unexpected model list.")
            seen_tokens.add(next_token)
            params = {"pageSize": GOOGLE_PAGE_SIZE, "pageToken": next_token}
        return sort_models(models)

    async def complete(self, api_key: str, request: CompletionRequest) -> Completion:
        contents: list[dict[str, Any]] = []
        system_parts: list[str] = []
        for message in request.messages:
            role = message.get("role", "user")
            content = message.get("content", "")
            if role == "system":
                system_parts.append(content)
                continue
            contents.append(
                {
                    "role": "model" if role == "assistant" else "user",
                    "parts": [{"text": content}],
                }
            )
        body: dict[str, Any] = {"contents": contents}
        if system_parts:
            body["systemInstruction"] = {"parts": [{"text": "\n\n".join(system_parts)}]}
        generation: dict[str, Any] = {}
        if request.temperature is not None:
            generation["temperature"] = request.temperature
        if request.max_tokens is not None:
            generation["maxOutputTokens"] = request.max_tokens
        if generation:
            body["generationConfig"] = generation
        model_id = request.model.removeprefix("models/")
        url = f"{self.base_url}/models/{quote(model_id, safe='')}:generateContent"
        data = await request_json(
            "POST",
            url,
            headers=self._headers(api_key, json_body=True),
            timeout_s=self.timeout_s,
            action="completion",
            body=body,
        )
        candidates = data.get("candidates")
        if (
            not isinstance(candidates, list)
            or not candidates
            or not isinstance(candidates[0], dict)
        ):
            raise ProviderError("protocol", "The provider returned an unexpected completion.")
        first = candidates[0]
        content = first.get("content")
        parts = content.get("parts") if isinstance(content, dict) else None
        if not isinstance(parts, list):
            raise ProviderError("protocol", "The provider returned an unexpected completion.")
        text = "".join(
            part["text"]
            for part in parts
            if isinstance(part, dict) and isinstance(part.get("text"), str)
        )
        usage = data.get("usageMetadata") if isinstance(data.get("usageMetadata"), dict) else {}
        finish_reason = first.get("finishReason")
        return Completion(
            text=text,
            input_tokens=int_or_none(usage.get("promptTokenCount")),
            output_tokens=int_or_none(usage.get("candidatesTokenCount")),
            finish_reason=finish_reason if isinstance(finish_reason, str) else None,
        )
