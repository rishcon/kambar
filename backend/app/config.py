from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import List
from pathlib import Path

# Always load .env from project root (one level up from backend/)
ENV_FILE = Path(__file__).parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL", "MINIO_ENDPOINT", "REDIS_URL", mode="before")
    @classmethod
    def strip_whitespace(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v

    # App
    APP_ENV: str = "development"
    SECRET_KEY: str = "dev-secret-key-kambar-platform-2026-change-in-prod"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://kambar:LazerLazer12150305!@localhost:5433/kambar"
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5433
    POSTGRES_USER: str = "kambar"
    POSTGRES_PASSWORD: str = "LazerLazer12150305!"
    POSTGRES_DB: str = "kambar"

    # Redis
    REDIS_URL: str = "redis://:LazerLazer12150305!@localhost:6379/0"
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: str = "LazerLazer12150305!"

    # MinIO
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_PUBLIC_URL: str = ""  # Public-facing URL for browser access (e.g. https://example.com/storage)
    MINIO_ACCESS_KEY: str = "kambar_minio"
    MINIO_SECRET_KEY: str = "LazerLazer12150305!"
    MINIO_BUCKET_AVATARS: str = "avatars"
    MINIO_BUCKET_FILES: str = "files"
    MINIO_USE_SSL: bool = False

    # Email
    EMAIL_FROM: str = "noreply@kambar.app"
    RESEND_API_KEY: str = ""

    # Media Server
    MEDIA_SERVER_URL: str = "http://localhost:3000"
    MEDIA_SERVER_SECRET: str = "media-server-secret"

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Rate Limiting
    RATE_LIMIT_LOGIN_MAX: int = 5
    RATE_LIMIT_LOGIN_WINDOW: int = 900

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"


settings = Settings()
