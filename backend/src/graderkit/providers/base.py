"""ModelProvider Protocol, normalized model data and provider errors."""

from dataclasses import dataclass
from typing import Literal, Protocol

ProviderErrorKind = Literal["auth", "rate_limit", "unavailable", "invalid_request", "protocol"]


@dataclass(frozen=True, slots=True)
class ModelInfo:
    id: str
    name: str
    context_window: int | None = None
    input_price: float | None = None
    output_price: float | None = None


@dataclass(frozen=True, slots=True)
class CompletionRequest:
    model: str
    messages: list[dict[str, str]]
    temperature: float | None = 0.0
    max_tokens: int | None = None


@dataclass(frozen=True, slots=True)
class Completion:
    text: str
    input_tokens: int | None = None
    output_tokens: int | None = None
    finish_reason: str | None = None


class ProviderError(Exception):
    def __init__(
        self,
        kind: ProviderErrorKind,
        message: str,
        *,
        retryable: bool = False,
        retry_after: float | None = None,
    ) -> None:
        super().__init__(message)
        self.kind = kind
        self.message = message
        self.retryable = retryable
        self.retry_after = retry_after


class ModelProvider(Protocol):
    slug: str

    async def list_models(self, api_key: str) -> list[ModelInfo]: ...

    async def complete(self, api_key: str, request: CompletionRequest) -> Completion: ...
