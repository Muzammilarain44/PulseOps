"""PulseOps API — FastAPI application entry point.

Run:  uvicorn app.main:app --reload
Docs: /docs (Swagger UI) and /redoc
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1 import auth, dashboard, incidents, monitors, notifications, status_pages
from app.core.config import settings
from app.core.database import engine
from app.workers.scheduler import start_scheduler, stop_scheduler

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("pulseops")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.secret_key == "dev-only-change-me" and settings.environment == "production":
        raise RuntimeError("SECRET_KEY must be set to a real secret in production.")
    start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description=(
        "Website & API monitoring SaaS backend: uptime/downtime detection, "
        "response-time analytics, SSL expiry monitoring, incidents, "
        "notifications and public status pages. All dashboard numbers come "
        "from real stored monitoring results."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(Exception)
async def unhandled_exception(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


@app.get("/", tags=["Health"], summary="Service info")
def root():
    return {"service": settings.app_name, "version": settings.version,
            "docs": "/docs", "health": "/health"}


@app.get("/health", tags=["Health"], summary="Health check (includes database)")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception:
        db_status = "unavailable"
    return {"status": "ok" if db_status == "ok" else "degraded",
            "version": settings.version, "database": db_status}


for module in (auth, monitors, dashboard, incidents, notifications, status_pages):
    app.include_router(module.router, prefix="/api/v1")
