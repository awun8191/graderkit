from fastapi import FastAPI

from evalshelf import __version__


def create_app() -> FastAPI:
    app = FastAPI(
        title="EvalShelf API",
        version=__version__,
        docs_url="/api/v1/docs",
        redoc_url=None,
        openapi_url="/api/v1/openapi.json",
    )

    @app.get("/api/v1/health", tags=["system"])
    async def health() -> dict[str, str]:
        return {"status": "ok", "version": __version__}

    return app


app = create_app()
