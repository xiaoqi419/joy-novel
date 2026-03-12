from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import chapter_orm, project_orm, workflow_orm
from app.schemas import WorkflowRun, WorkflowRunCreate

router = APIRouter(prefix="/projects/{project_id}/chapters/{chapter_id}/workflows", tags=["workflows"])


@router.post("/run", response_model=WorkflowRun)
def run_workflow(
    project_id: str,
    chapter_id: str,
    payload: WorkflowRunCreate,
    db: Session = Depends(get_db),
) -> WorkflowRun:
    project = db.get(project_orm.Project, project_id)
    chapter = db.get(chapter_orm.Chapter, chapter_id)
    if project is None or chapter is None or str(chapter.project_id) != project_id:
        raise HTTPException(status_code=404, detail="Project/Chapter not found")

    workflow_run = workflow_orm.WorkflowRun(
        project_id=project_id,
        chapter_id=chapter_id,
        status="pending",
        mutual_review_enabled=payload.mutual_review_enabled,
    )
    db.add(workflow_run)
    db.commit()
    db.refresh(workflow_run)
    return WorkflowRun.model_validate(workflow_run)


@router.get("", response_model=list[WorkflowRun])
def list_workflows(
    project_id: str, chapter_id: str, db: Session = Depends(get_db)
) -> list[WorkflowRun]:
    stmt = (
        select(workflow_orm.WorkflowRun)
        .where(workflow_orm.WorkflowRun.project_id == project_id)
        .where(workflow_orm.WorkflowRun.chapter_id == chapter_id)
        .order_by(workflow_orm.WorkflowRun.started_at.desc().nullslast())
    )
    runs = db.execute(stmt).scalars().all()
    return [WorkflowRun.model_validate(run) for run in runs]
