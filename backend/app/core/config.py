"""Application settings, loaded from environment variables / .env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "PulseOps API"
    version: str = "1.0.0"
    environment: str = "development"

    # PostgreSQL in production; SQLite is accepted for local development/tests.
    database_url: str = "sqlite:///./pulseops.db"

    secret_key: str = "dev-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14

    # Comma-separated CORS origins.
    frontend_origin: str = "http://localhost:5173"

    monitoring_default_interval: int = 300  # seconds
    monitoring_timeout: int = 10  # seconds
    monitoring_enabled: bool = True
    scheduler_tick_seconds: int = 15
    max_monitors_per_user: int = 50
    failure_threshold: int = 2  # consecutive failures before an incident opens
    recovery_threshold: int = 1  # consecutive successes before it auto-resolves
    slow_response_ms: int = 500
    max_response_bytes: int = 1_000_000

    auth_rate_limit: int = 20  # attempts per window per IP
    auth_rate_window_seconds: int = 300

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_use_tls: bool = True

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.frontend_origin.split(",") if o.strip()]

    @property
    def email_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_from)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
