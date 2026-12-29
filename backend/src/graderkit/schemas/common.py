from datetime import UTC, datetime


def iso_utc(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def iso_utc_optional(value: datetime | None) -> str | None:
    return None if value is None else iso_utc(value)
