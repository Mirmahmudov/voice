from fastapi import APIRouter

from app.api import agent, auth, branches, companies, devices, recordings

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(companies.router)
api_router.include_router(branches.router)
api_router.include_router(devices.router)
api_router.include_router(recordings.router)
api_router.include_router(agent.router)
