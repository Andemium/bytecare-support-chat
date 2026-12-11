import os
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT_DIR / ".env"


if ENV_FILE.exists():
    for raw_line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "ByteCare — поддержка магазина электроники")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./bytecare.db")
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY", "dev-only-change-me-before-deployment-please"
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    )
    JWT_ALGORITHM: str = "HS256"


settings = Settings()
