from pydantic import BaseModel, Field

from graderkit import __version__


class Health(BaseModel):
    status: str = "ok"
    version: str = __version__


class Passphrase(BaseModel):
    passphrase: str = Field(
        min_length=10,
        max_length=200,
        json_schema_extra={"format": "password"},
    )


class VaultStatus(BaseModel):
    initialized: bool
    unlocked: bool
