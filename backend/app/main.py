import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.bootstrap import ensure_superadmin, init_database, init_storage
from app.config import settings
from app.tasks import offline_watcher, retention_worker

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_database()
    init_storage()
    await ensure_superadmin()
    stop = asyncio.Event()
    watcher = asyncio.create_task(offline_watcher(stop))
    retention = asyncio.create_task(retention_worker(stop))
    yield
    stop.set()
    watcher.cancel()
    retention.cancel()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="0.1.0",
    lifespan=lifespan,
)

# CORS — web panel uchun (ishlab chiqarishda domenni cheklang)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_PREFIX)


@app.get("/health", tags=["system"])
async def health():
    return {"status": "ok", "service": settings.PROJECT_NAME, "env": settings.ENV}
