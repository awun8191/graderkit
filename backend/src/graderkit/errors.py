"""Domain exceptions. The API layer maps these to problem+json responses."""


class DomainError(Exception):
    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class NotFound(DomainError):
    pass


class Conflict(DomainError):
    pass


class VaultLocked(DomainError):
    pass


class InvalidPassphrase(DomainError):
    pass


class FileTooLarge(DomainError):
    pass


class ValidationFailed(DomainError):
    def __init__(
        self,
        detail: str,
        errors: list[dict[str, str]] | None = None,
    ) -> None:
        super().__init__(detail)
        self.errors = errors or []
