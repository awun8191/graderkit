from fastapi import APIRouter

from graderkit.schemas.vault import Health

router = APIRouter(tags=["system"])


@router.get("/health")
async def health() -> Health:
    return Health()
