from fastapi import APIRouter

from graderkit.api.deps import SpecsDep
from graderkit.schemas.keys import Provider, ProviderList

router = APIRouter(tags=["providers"])


@router.get("/providers")
async def list_providers(specs: SpecsDep) -> ProviderList:
    return ProviderList(items=[Provider.model_validate(spec) for spec in specs])
