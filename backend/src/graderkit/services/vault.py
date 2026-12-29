import os
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from graderkit.crypto import (
    SALT_SIZE,
    SCRYPT_N,
    SCRYPT_P,
    SCRYPT_R,
    KeyRing,
    check_verifier,
    derive_key,
    make_verifier,
)
from graderkit.errors import Conflict, InvalidPassphrase, NotFound
from graderkit.models import Vault


@dataclass(frozen=True, slots=True)
class VaultState:
    initialized: bool
    unlocked: bool


def vault_status(session: Session, keyring: KeyRing) -> VaultState:
    initialized = session.get(Vault, 1) is not None
    return VaultState(initialized=initialized, unlocked=keyring.unlocked)


def setup_vault(session: Session, keyring: KeyRing, passphrase: str) -> VaultState:
    if session.get(Vault, 1) is not None:
        raise Conflict("The vault is already initialized.")
    salt = os.urandom(SALT_SIZE)
    key = derive_key(passphrase, salt, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P)
    nonce, ciphertext = make_verifier(key)
    now = datetime.now(UTC)
    session.add(
        Vault(
            id=1,
            kdf_salt=salt,
            kdf_params={"n": SCRYPT_N, "r": SCRYPT_R, "p": SCRYPT_P},
            verifier_nonce=nonce,
            verifier_ciphertext=ciphertext,
            created_at=now,
            updated_at=now,
        )
    )
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise Conflict("The vault is already initialized.") from None
    keyring.set(key)
    return VaultState(initialized=True, unlocked=True)


def unlock_vault(session: Session, keyring: KeyRing, passphrase: str) -> VaultState:
    vault = session.get(Vault, 1)
    if vault is None:
        raise NotFound("The vault is not initialized.")
    params = vault.kdf_params or {}
    key = derive_key(
        passphrase,
        vault.kdf_salt,
        n=int(params.get("n", SCRYPT_N)),
        r=int(params.get("r", SCRYPT_R)),
        p=int(params.get("p", SCRYPT_P)),
    )
    if not check_verifier(key, vault.verifier_nonce, vault.verifier_ciphertext):
        raise InvalidPassphrase("The passphrase is not correct.")
    keyring.set(key)
    return VaultState(initialized=True, unlocked=True)


def lock_vault(session: Session, keyring: KeyRing) -> VaultState:
    keyring.clear()
    return vault_status(session, keyring)
