from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "VOXPATH"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"

    # Groq AI
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GROQ_WHISPER_MODEL: str = "whisper-large-v3-turbo"
    GROQ_TEMPERATURE: float = 0.3
    GROQ_TIMEOUT_SECONDS: float = 25.0

    # Database
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'voxpath.db').as_posix()}"
    AUTO_SEED_DEMO_ON_FIRST_INIT: bool = True

    # Security
    SECRET_KEY: str = "voxpath-dev-secret-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    RATE_LIMIT_ENABLED: bool = True

    # Routing & Maps
    ROUTING_PROVIDER: str = "osrm"
    ROUTING_API_URL: str = "https://router.project-osrm.org"
    ROUTING_API_KEY: str = ""
    MAP_PROVIDER_KEY: str = ""

    # Vision
    VISION_MODEL_PATH: str = str(ROOT_DIR / "models" / "yolov8n.pt")
    VISION_CONFIDENCE_THRESHOLD: float = 0.35
    VISION_IOU_THRESHOLD: float = 0.45

    # File uploads
    UPLOAD_DIR: str = str(BACKEND_DIR / "uploads")
    MAX_UPLOAD_MB: int = 5

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024

    @property
    def resolved_upload_dir(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def resolved_vision_model_path(self) -> Path:
        p = Path(self.VISION_MODEL_PATH)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
