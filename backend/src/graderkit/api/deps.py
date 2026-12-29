from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from graderkit.config import Settings
from graderkit.crypto.keyring import KeyRing
from graderkit.providers.base import ModelProvider
from graderkit.providers.cache import ModelCache
from graderkit.providers.catalog import ProviderSpec


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_session(request: Request) -> Iterator[Session]:
    session = request.app.state.session_factory()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def get_keyring(request: Request) -> KeyRing:
    return request.app.state.keyring


def get_providers(request: Request) -> dict[str, ModelProvider]:
    return request.app.state.providers


def get_provider_specs(request: Request) -> tuple[ProviderSpec, ...]:
    return request.app.state.provider_specs


def get_model_cache(request: Request) -> ModelCache:
    return request.app.state.model_cache


SessionDep = Annotated[Session, Depends(get_session)]
SettingsDep = Annotated[Settings, Depends(get_settings)]
KeyringDep = Annotated[KeyRing, Depends(get_keyring)]
ProvidersDep = Annotated[dict[str, ModelProvider], Depends(get_providers)]
SpecsDep = Annotated[tuple[ProviderSpec, ...], Depends(get_provider_specs)]
ModelCacheDep = Annotated[ModelCache, Depends(get_model_cache)]
