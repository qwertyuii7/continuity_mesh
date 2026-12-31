from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "ContinuityMesh"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite+aiosqlite:///./continuitymesh.db"
    secret_key: str = "local-dev-continuitymesh-secret-key"
    session_cookie_name: str = "cm_session"
    session_cookie_secure: bool = False
    cors_origins: str = "http://localhost:5173"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    llm_mode: Literal["auto", "gemini", "demo"] = "auto"
    demo_mode: bool = True
    log_level: str = "INFO"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip()) and self.llm_mode != "demo"


@lru_cache
def get_settings() -> Settings:
    return Settings()
