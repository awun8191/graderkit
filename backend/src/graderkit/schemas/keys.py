from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer

ProviderSlug = Literal["openrouter", "xiaomi", "google", "anthropic", "openai"]
ApiStyle = Literal["openai_compatible", "anthropic", "gemini"]


def _iso_utc(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


class Provider(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    slug: ProviderSlug
    name: str
    base_url: str
    api_style: ApiStyle
    docs_url: str | None = None


class ProviderModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    context_window: int | None = None
    input_price: float | None = None
    output_price: float | None = None


class ProviderList(BaseModel):
    items: list[Provider]


class ModelList(BaseModel):
    items: list[ProviderModel]


class ApiKeyCreate(BaseModel):
    provider: ProviderSlug
    label: str = Field(min_length=1, max_length=60)
    api_key: str = Field(
        min_length=8,
        max_length=500,
        json_schema_extra={"format": "password"},
    )


class ApiKeyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    provider: ProviderSlug
    label: str
    hint: str
    created_at: datetime
    last_tested_at: datetime | None = None
    last_test_ok: bool | None = None
    last_error: str | None = None

    @field_serializer("created_at", "last_tested_at", when_used="json")
    def _serialize_datetime(self, value: datetime | None) -> str | None:
        return None if value is None else _iso_utc(value)


class ApiKeyList(BaseModel):
    items: list[ApiKeyOut]


class KeyTestResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ok: bool
    model_count: int = Field(ge=0)
    latency_ms: int = Field(ge=0)
    error: str | None = None
