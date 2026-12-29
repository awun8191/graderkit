from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from graderkit.config import Settings

__all__ = [
    "database_url",
    "create_db_engine",
    "create_session_factory",
    "build_engine",
    "session_context",
]


def database_url(data_dir: Path) -> str:
    data_dir.mkdir(parents=True, exist_ok=True)
    path = (data_dir / "graderkit.db").resolve()
    return f"sqlite:///{path.as_posix()}"


def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=5000")
    finally:
        cursor.close()


def create_db_engine(url: str) -> Engine:
    engine = create_engine(url, connect_args={"check_same_thread": False})
    event.listen(engine, "connect", _set_sqlite_pragmas)
    return engine


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)


def build_engine(settings: Settings) -> Engine:
    return create_db_engine(database_url(settings.data_dir))


def session_context(engine: Engine) -> Iterator[Session]:
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close()
