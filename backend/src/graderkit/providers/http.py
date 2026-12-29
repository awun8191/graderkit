import email.utils
from datetime import UTC, datetime
from typing import Any

import httpx

from graderkit.providers.base import ProviderError
from graderkit.providers.retry import with_retry


def parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return max(float(value), 0.0)
    except ValueError:
        pass
    try:
        when = email.utils.parsedate_to_datetime(value)
    except TypeError, ValueError:
        return None
    if when is None:
        return None
    if when.tzinfo is None:
        when = when.replace(tzinfo=UTC)
    return max((when - datetime.now(UTC)).total_seconds(), 0.0)


def error_for_response(response: httpx.Response, action: str) -> ProviderError:
    status = response.status_code
    if status in (401, 403):
        kind = "auth"
        retryable = False
    elif status == 429:
        kind = "rate_limit"
        retryable = True
    elif status == 408 or status >= 500:
        kind = "unavailable"
        retryable = True
    else:
        kind = "invalid_request"
        retryable = False
    retry_after = parse_retry_after(response.headers.get("Retry-After")) if retryable else None
    return ProviderError(
        kind,
        f"The provider returned HTTP {status} for the {action}.",
        retryable=retryable,
        retry_after=retry_after,
    )


async def request_json(
    method: str,
    url: str,
    *,
    headers: dict[str, str],
    timeout_s: float,
    action: str,
    params: dict[str, Any] | None = None,
    body: dict[str, Any] | None = None,
) -> dict[str, Any]:
    async def do_request() -> dict[str, Any]:
        timeout = httpx.Timeout(timeout_s, connect=10.0)
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.request(
                    method,
                    url,
                    headers=headers,
                    params=params,
                    json=body,
                )
        except httpx.TimeoutException:
            raise ProviderError(
                "unavailable",
                f"The provider timed out for the {action}.",
                retryable=True,
            ) from None
        except httpx.HTTPError:
            raise ProviderError(
                "unavailable",
                f"The provider could not be reached for the {action}.",
                retryable=True,
            ) from None
        if response.status_code >= 400:
            raise error_for_response(response, action)
        try:
            data = response.json()
        except ValueError:
            raise ProviderError(
                "protocol", f"The provider returned invalid JSON for the {action}."
            ) from None
        if not isinstance(data, dict):
            raise ProviderError(
                "protocol", f"The provider returned an unexpected shape for the {action}."
            )
        return data

    return await with_retry(do_request)
