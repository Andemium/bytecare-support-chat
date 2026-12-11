from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import auth, chat
from app.config import settings
from app.core.logging import configure_logging
from app.core.middleware import RequestLoggingMiddleware

configure_logging()

BASE_DIR = Path(__file__).resolve().parent
app = FastAPI(
    title="ByteCare API",
    description=(
        "Чат-бот поддержки интернет-магазина электроники. "
        "Регистрация, JWT-аутентификация, диалоги и история сообщений."
    ),
    version="1.0.0",
)
app.add_middleware(RequestLoggingMiddleware)
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
app.include_router(auth.router)
app.include_router(chat.router)


@app.get("/", include_in_schema=False)
async def index() -> FileResponse:
    return FileResponse(BASE_DIR / "static" / "index.html")


@app.get("/health", tags=["Сервис"])
async def health() -> dict[str, str]:
    return {"status": "ok", "application": settings.APP_NAME}
