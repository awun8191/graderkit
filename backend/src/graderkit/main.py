from fastapi import FastAPI

from graderkit import __version__
from graderkit.api.errors import register_error_handlers
from graderkit.api.v1.router import api_router
from graderkit.config import Settings, get_settings
from graderkit.crypto import KeyRing
from graderkit.db import build_engine, create_session_factory
from graderkit.providers.cache import ModelCache
from graderkit.providers.catalog import provider_specs
from graderkit.providers.registry import build_providers


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="GraderKit API",
        version=__version__,
        docs_url="/api/v1/docs",
        redoc_url=None,
        openapi_url="/api/v1/openapi.json",
    )

    engine = build_engine(settings)
    specs = provider_specs(settings.provider_base_url_overrides)
    app.state.settings = settings
    app.state.engine = engine
    app.state.session_factory = create_session_factory(engine)
    app.state.keyring = KeyRing()
    app.state.provider_specs = specs
    app.state.providers = build_providers(specs, settings.provider_timeout_s)
    app.state.model_cache = ModelCache()

    register_error_handlers(app)
    app.include_router(api_router, prefix="/api/v1")
    return app


app = create_app()
