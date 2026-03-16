import asyncio
import sys

# Fix for Windows asyncpg + ProactorEventLoop
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from loguru import logger

from app.config import settings
from app.database import engine
from app.redis import get_redis, close_redis
from app.models import *  # noqa: F401, F403
from app.api import auth, users, groups, rooms, messages, friends
from app.ws.router import router as ws_router


async def _reset_online_users() -> None:
    """At startup, set all 'online' users to 'offline' — they have no WS connection yet."""
    from sqlalchemy import update
    from app.database import AsyncSessionLocal
    from app.models.user import User as UserModel
    async with AsyncSessionLocal() as db:
        await db.execute(
            update(UserModel)
            .where(UserModel.status == "online")
            .values(status="offline")
        )
        await db.commit()
    logger.info("Reset stale 'online' users to 'offline'")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Kambar backend...")
    await get_redis()
    logger.info("Redis connected")
    await _reset_online_users()

    try:
        from app.services.storage import ensure_buckets
        ensure_buckets()
        logger.info("MinIO buckets ready")
    except Exception as e:
        logger.warning(f"MinIO not available: {e}")

    yield

    logger.info("Shutting down...")
    await close_redis()
    await engine.dispose()


app = FastAPI(
    title="Kambar API",
    version="1.0.0",
    description="Kambar — modern communication platform",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if hasattr(exc, "status_code"):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": str(exc.detail)},
        )
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )


app.include_router(auth.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(groups.router, prefix="/api/v1")
app.include_router(rooms.router, prefix="/api/v1")
app.include_router(messages.router, prefix="/api/v1")
app.include_router(friends.router, prefix="/api/v1")
app.include_router(ws_router)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}
