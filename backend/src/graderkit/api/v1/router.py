from fastapi import APIRouter

from graderkit.api.v1.routes import cases, datasets, health, keys, projects, providers, vault

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(vault.router)
api_router.include_router(providers.router)
api_router.include_router(keys.router)
api_router.include_router(projects.router)
api_router.include_router(datasets.router)
api_router.include_router(cases.router)
