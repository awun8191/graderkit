"""AES-256-GCM and scrypt primitives for the vault and API keys."""

import hashlib
import hmac
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

VERIFIER_TEXT = b"graderkit-vault-v1"
SALT_SIZE = 16
KEY_SIZE = 32
NONCE_SIZE = 12
SCRYPT_N = 2**15
SCRYPT_R = 8
SCRYPT_P = 1
# scrypt with n=2^15, r=8 needs about 32 MiB, above OpenSSL's default cap.
SCRYPT_MAXMEM = 64 * 1024 * 1024


def derive_key(
    passphrase: str,
    salt: bytes,
    *,
    n: int = SCRYPT_N,
    r: int = SCRYPT_R,
    p: int = SCRYPT_P,
) -> bytes:
    if len(salt) != SALT_SIZE:
        raise ValueError("The salt must be 16 bytes.")
    return hashlib.scrypt(
        passphrase.encode("utf-8"),
        salt=salt,
        n=n,
        r=r,
        p=p,
        maxmem=SCRYPT_MAXMEM,
        dklen=KEY_SIZE,
    )


def _check_key(key: bytes) -> None:
    if len(key) != KEY_SIZE:
        raise ValueError("The key must be 32 bytes.")


def encrypt(
    key: bytes,
    plaintext: bytes,
    *,
    aad: bytes | None = None,
    nonce: bytes | None = None,
) -> tuple[bytes, bytes]:
    """Encrypt and return (nonce, ciphertext)."""
    _check_key(key)
    if nonce is None:
        nonce = os.urandom(NONCE_SIZE)
    elif len(nonce) != NONCE_SIZE:
        raise ValueError("The nonce must be 12 bytes.")
    ciphertext = AESGCM(key).encrypt(nonce, plaintext, aad)
    return nonce, ciphertext


def decrypt(
    key: bytes,
    nonce: bytes,
    ciphertext: bytes,
    *,
    aad: bytes | None = None,
) -> bytes:
    _check_key(key)
    return AESGCM(key).decrypt(nonce, ciphertext, aad)


def make_verifier(key: bytes) -> tuple[bytes, bytes]:
    """Return (nonce, ciphertext) for the fixed vault check text."""
    return encrypt(key, VERIFIER_TEXT)


def check_verifier(key: bytes, nonce: bytes, ciphertext: bytes) -> bool:
    try:
        plaintext = decrypt(key, nonce, ciphertext)
    except InvalidTag, ValueError:
        return False
    return hmac.compare_digest(plaintext, VERIFIER_TEXT)


def api_key_aad(provider: str) -> bytes:
    return f"graderkit:api_key:{provider}".encode()


def encrypt_api_key(key: bytes, api_key: bytes, provider: str) -> tuple[bytes, bytes]:
    """Return (nonce, ciphertext) bound to the provider."""
    return encrypt(key, api_key, aad=api_key_aad(provider))


def decrypt_api_key(key: bytes, nonce: bytes, ciphertext: bytes, provider: str) -> bytes:
    return decrypt(key, nonce, ciphertext, aad=api_key_aad(provider))
