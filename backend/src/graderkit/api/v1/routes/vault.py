from fastapi import APIRouter

from graderkit.api.deps import KeyringDep, SessionDep
from graderkit.schemas.vault import Passphrase, VaultStatus
from graderkit.services import vault as vault_service

router = APIRouter(prefix="/vault", tags=["vault"])


def _status(initialized: bool, unlocked: bool) -> VaultStatus:
    return VaultStatus(initialized=initialized, unlocked=unlocked)


@router.get("/status")
async def get_vault_status(session: SessionDep, keyring: KeyringDep) -> VaultStatus:
    state = vault_service.vault_status(session, keyring)
    return _status(state.initialized, state.unlocked)


@router.post("/setup", status_code=201)
async def setup_vault(
    body: Passphrase,
    session: SessionDep,
    keyring: KeyringDep,
) -> VaultStatus:
    state = vault_service.setup_vault(session, keyring, body.passphrase)
    return _status(state.initialized, state.unlocked)


@router.post("/unlock")
async def unlock_vault(
    body: Passphrase,
    session: SessionDep,
    keyring: KeyringDep,
) -> VaultStatus:
    state = vault_service.unlock_vault(session, keyring, body.passphrase)
    return _status(state.initialized, state.unlocked)


@router.post("/lock")
async def lock_vault(session: SessionDep, keyring: KeyringDep) -> VaultStatus:
    state = vault_service.lock_vault(session, keyring)
    return _status(state.initialized, state.unlocked)
