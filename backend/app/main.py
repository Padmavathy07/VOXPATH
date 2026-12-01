from contextlib import asynccontextmanager
import uuid
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import (
    admin,
    ai,
    auth,
    health,
    maps,
    notifications,
    reports,
    routes,
    speech,
    users,
    vision,
)
from app.core.config import get_settings
from app.core.logging import logger
from app.database.base import Base
from app.database.seed_demo import seed_demo_data
from app.database.session import SessionLocal, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.resolved_upload_dir.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    if settings.AUTO_SEED_DEMO_ON_FIRST_INIT:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    logger.info("VOXPATH backend initialized (%s)", settings.ENVIRONMENT)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="VOXPATH API",
        description="Voice-first Inclusive Mobility Assistant Backend",
        version=settings.APP_VERSION,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_id_middleware(request: Request, call_next):
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())[:12]
        response = await call_next(request)
        response.headers["X-Request-ID"] = req_id
        return response

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.error("Unhandled server error on %s: %s", request.url.path, exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "An unexpected internal error occurred. Please try again."},
        )

    upload_dir = settings.resolved_upload_dir
    app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")

    for router in (
        health.router,
        auth.router,
        users.router,
        ai.router,
        speech.router,
        vision.router,
        reports.router,
        maps.router,
        routes.router,
        notifications.router,
        admin.router,
    ):
        app.include_router(router, prefix="/api")

    return app


app = create_app()
