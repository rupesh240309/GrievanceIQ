"""GrievanceIQ API entry point.

Serves the REST API under /api and, in production, the built React SPA from
frontend/dist. Run with:  uvicorn main:app --host 0.0.0.0 --port 3000
"""
from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from config import settings
from database import Base, engine
from routes import ai_routes, analytics_routes, auth, complaints, recommendations, reports

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("grievanceiq")

app = FastAPI(
    title="GrievanceIQ API",
    description="AI-powered grievance root-cause intelligence and repeat-complaint prevention.",
    version=settings.version,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://.*\.(e2b\.dev|gensparksite\.com|pages\.dev)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    from ai.classifier import get_classifier

    model = get_classifier()
    log.info(
        "classifier ready: %s training examples, %s features, %s categories",
        model.training_size,
        len(model.vectorizer.get_feature_names_out()),
        len(model.categories),
    )
    log.info("demo_mode=%s database=%s", settings.demo_mode, settings.database_url.split("@")[-1])


# --------------------------------------------------------------------------
# API routers
# --------------------------------------------------------------------------
app.include_router(auth.router, prefix="/api")
app.include_router(complaints.router, prefix="/api")
app.include_router(analytics_routes.router, prefix="/api")
app.include_router(ai_routes.router, prefix="/api")
app.include_router(recommendations.router, prefix="/api")
app.include_router(reports.router, prefix="/api")


@app.get("/api/health", tags=["system"])
def health():
    from sqlalchemy import text

    db_ok = True
    detail = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        db_ok = False
        detail = str(exc)
    from models import Complaint

    count = 0
    if db_ok:
        from database import SessionLocal

        session = SessionLocal()
        try:
            count = session.query(Complaint).count()
        finally:
            session.close()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": settings.version,
        "database": {"connected": db_ok, "dialect": engine.dialect.name, "detail": detail},
        "complaints": count,
        "demo_mode": settings.demo_mode,
    }


# --------------------------------------------------------------------------
# Consistent JSON error envelope
# --------------------------------------------------------------------------
@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation failed",
            "errors": [
                {"field": ".".join(str(part) for part in err["loc"][1:]) or "body", "message": err["msg"]}
                for err in exc.errors()
            ],
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException):
    if request.url.path.startswith("/api"):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    return await _spa_fallback(request)


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):  # pragma: no cover
    log.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# --------------------------------------------------------------------------
# SPA hosting (built frontend)
# --------------------------------------------------------------------------
DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    def serve_index():
        return FileResponse(DIST / "index.html")


async def _spa_fallback(request: Request):
    path = request.url.path
    if path.startswith("/api"):
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    candidate = DIST / path.lstrip("/")
    if DIST.exists() and candidate.is_file():
        return FileResponse(candidate)
    index = DIST / "index.html"
    if index.exists():
        return FileResponse(index)
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Frontend build not found. Run 'npm run build' in frontend/ (or use the Vite dev server).",
            "api_docs": "/api/docs",
        },
    )


app.add_api_route("/{full_path:path}", _spa_fallback, methods=["GET"], include_in_schema=False)
