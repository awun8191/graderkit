from typing import Annotated

from fastapi import APIRouter, Path, Query, Response

from graderkit.api.deps import KeyringDep, ModelCacheDep, ProvidersDep, SessionDep
from graderkit.schemas.keys import (
    ApiKeyCreate,
    ApiKeyList,
    ApiKeyOut,
    KeyTestResult,
    ModelList,
    ProviderModel,
)
from graderkit.services import key_service

router = APIRouter(prefix="/keys", tags=["keys"])

KeyId = Annotated[int, Path(ge=1)]


@router.get("")
async def list_keys(session: SessionDep) -> ApiKeyList:
    rows = key_service.list_keys(session)
    return ApiKeyList(items=[ApiKeyOut.model_validate(row) for row in rows])


@router.post("", status_code=201)
async def create_key(
    body: ApiKeyCreate,
    session: SessionDep,
    keyring: KeyringDep,
) -> ApiKeyOut:
    row = key_service.create_key(
        session,
        keyring,
        provider=body.provider,
        label=body.label,
        api_key=body.api_key,
    )
    return ApiKeyOut.model_validate(row)


@router.delete("/{key_id}", status_code=204)
async def delete_key(
    key_id: KeyId,
    session: SessionDep,
    cache: ModelCacheDep,
) -> Response:
    key_service.delete_key(session, cache, key_id)
    return Response(status_code=204)


@router.post("/{key_id}/test")
async def test_key(
    key_id: KeyId,
    session: SessionDep,
    keyring: KeyringDep,
    providers: ProvidersDep,
    cache: ModelCacheDep,
) -> KeyTestResult:
    result = await key_service.test_key(session, keyring, providers, cache, key_id)
    return KeyTestResult.model_validate(result)


@router.get("/{key_id}/models")
async def list_key_models(
    key_id: KeyId,
    session: SessionDep,
    keyring: KeyringDep,
    providers: ProvidersDep,
    cache: ModelCacheDep,
    refresh: Annotated[bool, Query()] = False,
) -> ModelList:
    models = await key_service.list_models(
        session,
        keyring,
        providers,
        cache,
        key_id,
        refresh=refresh,
    )
    return ModelList(items=[ProviderModel.model_validate(model) for model in models])
