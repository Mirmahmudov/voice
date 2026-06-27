from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Umumiy
    ENV: str = "development"
    PROJECT_NAME: str = "Voice Recorder Platform"
    API_PREFIX: str = "/api/v1"

    # Xavfsizlik
    SECRET_KEY: str = "change_me"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    DEVICE_TOKEN_BYTES: int = 32
    ALGORITHM: str = "HS256"

    # PostgreSQL
    POSTGRES_USER: str = "voice"
    POSTGRES_PASSWORD: str = "voice"
    POSTGRES_DB: str = "voicedb"
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432

    # To'liq DB URL override (dev uchun SQLite ishlatish mumkin)
    # Misol: sqlite+aiosqlite:///./data/dev.db
    DATABASE_URL: str | None = None

    # Storage backend: "minio" (production) yoki "local" (dev, lokal fayl)
    STORAGE_BACKEND: str = "minio"
    LOCAL_STORAGE_DIR: str = "./data/audio"

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379

    # MinIO
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin"
    MINIO_BUCKET: str = "recordings"
    MINIO_SECURE: bool = False

    # Defaultlar (paneldan sozlanadi)
    DEFAULT_SEGMENT_SECONDS: int = 1800
    DEFAULT_RETENTION_DAYS: int = 0  # 0 = cheksiz

    # Birinchi super admin
    FIRST_SUPERADMIN_EMAIL: str = "admin@voice.local"
    FIRST_SUPERADMIN_PASSWORD: str = "admin12345"

    # Telegram
    TELEGRAM_BOT_TOKEN: str = ""
    DAILY_REPORT_HOUR: int = 20  # Toshkent vaqti (UTC+5)

    @property
    def database_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
