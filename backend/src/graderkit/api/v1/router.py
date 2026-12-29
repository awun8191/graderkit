from fastapi import APIRouter

from graderkit.api.v1.routes import health, keys, projects, providers, vault

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(vault.router)
api_router.include_router(providers.router)
api_router.include_router(keys.router)
api_router.include_router(projects.router)
