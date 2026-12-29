from graderkit.providers.anthropic import AnthropicProvider
from graderkit.providers.base import ModelProvider
from graderkit.providers.catalog import ProviderSpec
from graderkit.providers.google import GoogleProvider
from graderkit.providers.openai_compatible import OpenAICompatibleProvider


def build_providers(
    specs: tuple[ProviderSpec, ...],
    timeout_s: float,
) -> dict[str, ModelProvider]:
    providers: dict[str, ModelProvider] = {}
    for spec in specs:
        if spec.api_style == "openai_compatible":
            providers[spec.slug] = OpenAICompatibleProvider(spec.slug, spec.base_url, timeout_s)
        elif spec.api_style == "anthropic":
            providers[spec.slug] = AnthropicProvider(spec.base_url, timeout_s)
        elif spec.api_style == "gemini":
            providers[spec.slug] = GoogleProvider(spec.base_url, timeout_s)
        else:
            raise ValueError(f"Unknown provider API style: {spec.api_style}")
    return providers
