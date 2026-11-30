"""Runtime configuration for GrievanceIQ.

Everything is environment-driven so the same code runs against a managed
PostgreSQL (e.g. Supabase) in production and a local instance in development.
"""
from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent


def _load_dotenv() -> None:
    """Minimal .env loader (no extra dependency).

    Looks for a .env at the repo root, existing environment variables win.
    """
    for candidate in (ROOT_DIR / ".env", BASE_DIR / ".env"):
        if not candidate.exists():
            continue
        for raw in candidate.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


_load_dotenv()


def _bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    app_name: str = "GrievanceIQ"
    version: str = "1.0.0"
    api_prefix: str = "/api"

    # --- Database -------------------------------------------------------
    # Set DATABASE_URL to a Supabase / managed Postgres URL in production.
    # SAMPLE: postgresql+psycopg://user:pass@host:5432/dbname
    database_url: str = os.getenv(
        "DATABASE_URL",
        os.getenv(
            "SUPABASE_DB_URL",
            "postgresql+psycopg://grievance:grievance_dev_pw@127.0.0.1:5432/grievanceiq",
        ),
    )

    # --- Auth -----------------------------------------------------------
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-insecure-secret-change-me")
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = int(os.getenv("ACCESS_TOKEN_MINUTES", "720"))
    allow_self_registration: bool = _bool(os.getenv("ALLOW_SELF_REGISTRATION"), True)

    # --- CORS -----------------------------------------------------------
    cors_origins: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173",
        ).split(",")
        if origin.strip()
    ]

    # --- AI / demo mode -------------------------------------------------
    demo_mode: bool = _bool(os.getenv("DEMO_MODE"), True)
    similar_threshold: float = float(os.getenv("SIMILARITY_THRESHOLD", "0.42"))
    duplicate_threshold: float = float(os.getenv("DUPLICATE_THRESHOLD", "0.62"))
    seed_admin_email: str = os.getenv("SEED_ADMIN_EMAIL", "admin@grievanceiq.gov.in")
    seed_admin_password: str = os.getenv("SEED_ADMIN_PASSWORD", "Admin@12345")
    seed_officer_email: str = os.getenv("SEED_OFFICER_EMAIL", "officer@grievanceiq.gov.in")
    seed_officer_password: str = os.getenv("SEED_OFFICER_PASSWORD", "Officer@12345")

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


settings = Settings()
