import os

import pytest
from cryptography.exceptions import InvalidTag

from graderkit.crypto import (
    KEY_SIZE,
    NONCE_SIZE,
    SALT_SIZE,
    SCRYPT_N,
    SCRYPT_P,
    SCRYPT_R,
    VERIFIER_TEXT,
    api_key_aad,
    check_verifier,
    decrypt,
    decrypt_api_key,
    derive_key,
    encrypt,
    encrypt_api_key,
    make_verifier,
)


@pytest.fixture(scope="module")
def salt() -> bytes:
    return b"\x01" * SALT_SIZE


@pytest.fixture(scope="module")
def key(salt: bytes) -> bytes:
    return derive_key("correct horse battery staple", salt)


def test_scrypt_parameters_and_derivation(salt: bytes):
    assert (SCRYPT_N, SCRYPT_R, SCRYPT_P) == (2**15, 8, 1)
    assert SALT_SIZE == 16
    assert KEY_SIZE == 32
    assert NONCE_SIZE == 12

    first = derive_key("passphrase-123", salt)
    second = derive_key("passphrase-123", salt)

    assert first == second
    assert len(first) == 32
    assert derive_key("passphrase-123", b"\x02" * SALT_SIZE) != first
    assert derive_key("passphrase-124", salt) != first


def test_aes_gcm_roundtrip_and_nonce_uniqueness(key: bytes):
    nonce1, ciphertext1 = encrypt(key, b"secret value")
    nonce2, ciphertext2 = encrypt(key, b"secret value")

    assert len(nonce1) == 12
    assert len(ciphertext1) == len(b"secret value") + 16
    assert nonce1 != nonce2
    assert ciphertext1 != ciphertext2
    assert decrypt(key, nonce1, ciphertext1) == b"secret value"
    assert decrypt(key, nonce2, ciphertext2) == b"secret value"


def test_verifier_roundtrip_and_wrong_passphrase_fails(salt: bytes, key: bytes):
    nonce, ciphertext = make_verifier(key)
    assert len(nonce) == 12
    assert len(ciphertext) == len(VERIFIER_TEXT) + 16
    assert check_verifier(key, nonce, ciphertext) is True

    wrong_key = derive_key("wrong passphrase", salt)
    assert check_verifier(wrong_key, nonce, ciphertext) is False
    with pytest.raises(InvalidTag):
        decrypt(wrong_key, nonce, ciphertext)


def test_tamper_detection(key: bytes):
    nonce, ciphertext = make_verifier(key)
    tampered = bytes([ciphertext[0] ^ 0x01]) + ciphertext[1:]

    assert check_verifier(key, nonce, tampered) is False
    with pytest.raises(InvalidTag):
        decrypt(key, nonce, tampered)

    wrong_nonce = bytes([nonce[0] ^ 0x01]) + nonce[1:]
    assert check_verifier(key, wrong_nonce, ciphertext) is False


def test_api_key_aad_binds_provider(key: bytes):
    nonce, ciphertext = encrypt_api_key(key, b"sk-my-key", "openai")
    assert len(nonce) == 12
    assert nonce == os.urandom(12) or len(nonce) == 12
    assert decrypt_api_key(key, nonce, ciphertext, "openai") == b"sk-my-key"
    assert api_key_aad("openai") == b"graderkit:api_key:openai"

    with pytest.raises(InvalidTag):
        decrypt_api_key(key, nonce, ciphertext, "openrouter")
    with pytest.raises(InvalidTag):
        decrypt(key, nonce, ciphertext)
