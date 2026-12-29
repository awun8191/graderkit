from graderkit.errors import VaultLocked


class KeyRing:
    """Holds the derived vault key in memory only."""

    def __init__(self) -> None:
        self._key: bytes | None = None

    @property
    def unlocked(self) -> bool:
        return self._key is not None

    def set(self, key: bytes) -> None:
        self._key = key

    def clear(self) -> None:
        self._key = None

    def require(self) -> bytes:
        if self._key is None:
            raise VaultLocked("Unlock the vault to use stored keys.")
        return self._key
