from collections.abc import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session

from app.core.config import get_settings
from app.core.logging import logger


def _create_engine():
    settings = get_settings()
    db_url = settings.DATABASE_URL
    connect_args = {}
    if db_url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    return create_engine(db_url, connect_args=connect_args, pool_pre_ping=True)


engine = _create_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

_postgis_available: bool | None = None


def check_postgis_available() -> bool:
    global _postgis_available
    if _postgis_available is not None:
        return _postgis_available
    if engine.dialect.name != "postgresql":
        _postgis_available = False
        return False
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT PostGIS_Version()"))
        _postgis_available = True
    except Exception as exc:
        logger.info("PostGIS not active, using Haversine fallback: %s", exc)
        _postgis_available = False
    return _postgis_available


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
