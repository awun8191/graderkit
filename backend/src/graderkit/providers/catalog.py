from dataclasses import dataclass, replace


@dataclass(frozen=True, slots=True)
class ProviderSpec:
    slug: str
    name: str
    base_url: str
    api_style: str
    docs_url: str | None = None


CATALOG: tuple[ProviderSpec, ...] = (
    ProviderSpec(
        slug="openrouter",
        name="OpenRouter",
        base_url="https://openrouter.ai/api/v1",
        api_style="openai_compatible",
        docs_url="https://openrouter.ai/docs",
    ),
    ProviderSpec(
        slug="xiaomi",
        name="Xiaomi MiMo",
        base_url="https://api.xiaomimimo.com/v1",
        api_style="openai_compatible",
        docs_url="https://platform.xiaomimimo.com",
    ),
    ProviderSpec(
        slug="google",
        name="Google Gemini",
        base_url="https://generativelanguage.googleapis.com/v1beta",
        api_style="gemini",
        docs_url="https://ai.google.dev/api",
    ),
    ProviderSpec(
        slug="anthropic",
        name="Anthropic",
        base_url="https://api.anthropic.com/v1",
        api_style="anthropic",
        docs_url="https://docs.anthropic.com/en/api",
    ),
    ProviderSpec(
        slug="openai",
        name="OpenAI",
        base_url="https://api.openai.com/v1",
        api_style="openai_compatible",
        docs_url="https://platform.openai.com/docs/api-reference",
    ),
)


def provider_specs(overrides: dict[str, str] | None = None) -> tuple[ProviderSpec, ...]:
    overrides = overrides or {}
    return tuple(
        replace(spec, base_url=overrides.get(spec.slug, spec.base_url).rstrip("/"))
        for spec in CATALOG
    )
