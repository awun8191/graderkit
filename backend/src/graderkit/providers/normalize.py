import re

from graderkit.providers.base import ModelInfo

_NON_CHAT_PATTERNS = (
    re.compile(r"(?:^|[-_./])embed(?:ding)?s?(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])tts(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])asr(?:[-_./]|$)"),
    re.compile(r"whisper"),
    re.compile(r"transcrib(?:e|ing|ed)"),
    re.compile(r"transcription"),
    re.compile(r"dall[-_ ]?e"),
    re.compile(r"(?:^|[-_./])image(?:s)?(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])moderation(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])sora(?:[-_./]|$)"),
    re.compile(r"(?:^|[-_./])realtime(?:[-_./]|$)"),
    re.compile(r"voiceclone"),
    re.compile(r"voicedesign"),
    re.compile(r"^(?:babbage|davinci|curie|ada)(?:[-_./]|$)"),
    re.compile(r"^(?:text|code)-(?:ada|babbage|curie|davinci)(?:[-_./]|$)"),
)


def is_non_chat_model_id(model_id: str) -> bool:
    """Detect clearly non-chat model families from IDs when capabilities are absent."""
    normalized = model_id.strip().lower()
    return any(pattern.search(normalized) for pattern in _NON_CHAT_PATTERNS)


def dedupe_models(models: list[ModelInfo]) -> list[ModelInfo]:
    by_id: dict[str, ModelInfo] = {}
    for model in models:
        by_id.setdefault(model.id, model)
    return list(by_id.values())


def sort_models(models: list[ModelInfo]) -> list[ModelInfo]:
    return sorted(
        dedupe_models(models),
        key=lambda model: (model.id.casefold(), model.id),
    )
