"""RFC 9457 problem+json handlers."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from graderkit.errors import (
    Conflict,
    FileTooLarge,
    InvalidPassphrase,
    NotFound,
    ValidationFailed,
    VaultLocked,
)
from graderkit.providers.base import ProviderError

PROBLEM_MEDIA_TYPE = "application/problem+json"

_TITLES = {
    401: "Invalid passphrase",
    404: "Not found",
    405: "Method not allowed",
    409: "Conflict",
    413: "File too large",
    422: "Validation failed",
    423: "Vault locked",
    502: "Provider error",
    500: "Internal server error",
}


def problem_response(
    status: int,
    title: str,
    detail: str,
    errors: list[dict[str, str]] | None = None,
) -> JSONResponse:
    body: dict[str, object] = {
        "type": "about:blank",
        "title": title,
        "status": status,
        "detail": detail,
    }
    if errors:
        body["errors"] = errors
    return JSONResponse(status_code=status, content=body, media_type=PROBLEM_MEDIA_TYPE)


async def _not_found(_request: Request, exc: NotFound) -> JSONResponse:
    return problem_response(404, _TITLES[404], exc.detail)


async def _conflict(_request: Request, exc: Conflict) -> JSONResponse:
    return problem_response(409, _TITLES[409], exc.detail)


async def _validation_failed(_request: Request, exc: ValidationFailed) -> JSONResponse:
    return problem_response(
        422,
        _TITLES[422],
        exc.detail,
        errors=exc.errors or None,
    )


async def _vault_locked(_request: Request, exc: VaultLocked) -> JSONResponse:
    return problem_response(423, _TITLES[423], exc.detail)


async def _invalid_passphrase(_request: Request, exc: InvalidPassphrase) -> JSONResponse:
    return problem_response(401, _TITLES[401], exc.detail)


async def _file_too_large(_request: Request, exc: FileTooLarge) -> JSONResponse:
    return problem_response(413, _TITLES[413], exc.detail)


async def _provider_error(_request: Request, exc: ProviderError) -> JSONResponse:
    return problem_response(502, _TITLES[502], exc.message)


def _loc_field(loc: tuple) -> str:
    parts = [str(part) for part in loc if part not in ("body", "query", "path", "header")]
    return ".".join(parts) or "request"


async def _request_validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {"field": _loc_field(err.get("loc", ())), "message": err.get("msg", "Invalid value.")}
        for err in exc.errors()
    ]
    return problem_response(
        422,
        _TITLES[422],
        "The request has an invalid field.",
        errors=errors,
    )


async def _http_exception(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    title = _TITLES.get(exc.status_code, "Request failed")
    return problem_response(exc.status_code, title, str(exc.detail))


async def _unexpected(_request: Request, _exc: Exception) -> JSONResponse:
    return problem_response(500, _TITLES[500], "An unexpected error occurred.")


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(NotFound, _not_found)
    app.add_exception_handler(Conflict, _conflict)
    app.add_exception_handler(ValidationFailed, _validation_failed)
    app.add_exception_handler(VaultLocked, _vault_locked)
    app.add_exception_handler(InvalidPassphrase, _invalid_passphrase)
    app.add_exception_handler(FileTooLarge, _file_too_large)
    app.add_exception_handler(ProviderError, _provider_error)
    app.add_exception_handler(RequestValidationError, _request_validation)
    app.add_exception_handler(StarletteHTTPException, _http_exception)
    app.add_exception_handler(Exception, _unexpected)
