import random
from collections.abc import Awaitable, Callable

from graderkit.providers.base import ProviderError

MAX_ATTEMPTS = 3
RETRY_DELAYS = (1.0, 2.0, 4.0)
MAX_RETRY_AFTER_S = 60.0


async def _sleep(seconds: float) -> None:
    import asyncio

    await asyncio.sleep(seconds)


async def with_retry[T](op: Callable[[], Awaitable[T]]) -> T:
    attempt = 1
    while True:
        try:
            return await op()
        except ProviderError as exc:
            if (
                not exc.retryable
                or exc.kind not in ("rate_limit", "unavailable")
                or attempt >= MAX_ATTEMPTS
            ):
                raise
            if exc.retry_after is not None:
                delay = min(max(exc.retry_after, 0.0), MAX_RETRY_AFTER_S)
            else:
                delay = RETRY_DELAYS[attempt - 1] * random.uniform(0.5, 1.0)
            await _sleep(delay)
            attempt += 1
