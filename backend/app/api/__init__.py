from fastapi import APIRouter

from app.api.chapter_workflows import router as chapter_workflows_router
from app.api.chapters import router as chapters_router
from app.api.projects import router as projects_router
from app.api.reviews import router as reviews_router
from app.api.workflow_execute import router as workflow_execute_router
from app.api.workflows import router as workflows_router

api_router = APIRouter(prefix="/api")
api_router.include_router(projects_router)
api_router.include_router(chapters_router)
api_router.include_router(chapter_workflows_router)
api_router.include_router(workflows_router)
api_router.include_router(workflow_execute_router)
api_router.include_router(reviews_router)
