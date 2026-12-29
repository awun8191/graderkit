from dataclasses import dataclass
from datetime import UTC, datetime
from time import perf_counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from graderkit.crypto import KeyRing, decrypt_api_key, encrypt_api_key
from graderkit.errors import Conflict, NotFound
from graderkit.models import ApiKey, Project
from graderkit.providers.base import ModelInfo, ModelProvider, ProviderError
from graderkit.providers.cache import ModelCache


@dataclass(frozen=True, slots=True)
class KeyTestOutcome:
    ok: bool
    model_count: int
    latency_ms: int
    error: str | None = None


def list_keys(session: Session) -> list[ApiKey]:
    return list(session.scalars(select(ApiKey).order_by(ApiKey.id)))


def create_key(
    session: Session,
    keyring: KeyRing,
    *,
    provider: str,
    label: str,
    api_key: str,
) -> ApiKey:
    master = keyring.require()
    nonce, ciphertext = encrypt_api_key(master, api_key.encode("utf-8"), provider)
    now = datetime.now(UTC)
    row = ApiKey(
        provider=provider,
        label=label,
        hint=api_key[-4:],
        ciphertext=ciphertext,
        nonce=nonce,
        created_at=now,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def delete_key(session: Session, cache: ModelCache, key_id: int) -> None:
    row = session.get(ApiKey, key_id)
    if row is None:
        raise NotFound("The API key does not exist.")
    used_by_project = session.scalar(
        select(Project.id).where(Project.judge_key_id == key_id).limit(1)
    )
    if used_by_project is not None:
        raise Conflict("A project or run uses this key. Select a new judge key first.")
    # shortcut: judge_run arrives in milestone 6; check it here too.
    session.delete(row)
    session.commit()
    cache.delete(key_id)


def _load_key_material(
    session: Session,
    keyring: KeyRing,
    key_id: int,
) -> tuple[bytes, str, bytes, bytes]:
    master = keyring.require()
    row = session.get(ApiKey, key_id)
    if row is None:
        raise NotFound("The API key does not exist.")
    material = (master, row.provider, row.nonce, row.ciphertext)
    # Release the read transaction before any provider HTTP call.
    session.rollback()
    return material


def _decrypt_key(master: bytes, provider: str, nonce: bytes, ciphertext: bytes) -> str:
    return decrypt_api_key(master, nonce, ciphertext, provider).decode("utf-8")


async def test_key(
    session: Session,
    keyring: KeyRing,
    providers: dict[str, ModelProvider],
    cache: ModelCache,
    key_id: int,
) -> KeyTestOutcome:
    master, provider_slug, nonce, ciphertext = _load_key_material(session, keyring, key_id)
    api_key = _decrypt_key(master, provider_slug, nonce, ciphertext)
    provider = providers[provider_slug]
    started = perf_counter()
    try:
        models = await provider.list_models(api_key)
    except ProviderError as exc:
        ok = False
        model_count = 0
        error: str | None = exc.message
    else:
        ok = True
        model_count = len(models)
        error = None
    latency_ms = int(round((perf_counter() - started) * 1000))
    row = session.get(ApiKey, key_id)
    if row is not None:
        row.last_tested_at = datetime.now(UTC)
        row.last_test_ok = ok
        row.last_error = error
        session.commit()
    if ok:
        cache.set(key_id, models)
    return KeyTestOutcome(ok=ok, model_count=model_count, latency_ms=latency_ms, error=error)


async def list_models(
    session: Session,
    keyring: KeyRing,
    providers: dict[str, ModelProvider],
    cache: ModelCache,
    key_id: int,
    *,
    refresh: bool,
) -> list[ModelInfo]:
    master, provider_slug, nonce, ciphertext = _load_key_material(session, keyring, key_id)
    if not refresh:
        cached = cache.get(key_id)
        if cached is not None:
            return cached
    api_key = _decrypt_key(master, provider_slug, nonce, ciphertext)
    models = await providers[provider_slug].list_models(api_key)
    cache.set(key_id, models)
    return models
