import time

from graderkit.providers.base import ModelInfo

MODEL_CACHE_TTL_S = 600.0


class ModelCache:
    """In-memory model lists per API key row."""

    def __init__(self, ttl_s: float = MODEL_CACHE_TTL_S) -> None:
        self._ttl_s = ttl_s
        self._items: dict[int, tuple[float, list[ModelInfo]]] = {}

    def get(self, key_id: int) -> list[ModelInfo] | None:
        entry = self._items.get(key_id)
        if entry is None:
            return None
        expires_at, models = entry
        if time.monotonic() >= expires_at:
            self._items.pop(key_id, None)
            return None
        return list(models)

    def set(self, key_id: int, models: list[ModelInfo]) -> None:
        self._items[key_id] = (time.monotonic() + self._ttl_s, list(models))

    def delete(self, key_id: int) -> None:
        self._items.pop(key_id, None)
