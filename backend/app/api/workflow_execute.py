from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import workflow_orm
from app.services.workflow_engine import WorkflowEngine

router = APIRouter(prefix="/workflows", tags=["workflows"])


@router.post("/{workflow_id}/execute")
def execute_workflow(workflow_id: str, db: Session = Depends(get_db)) -> dict[str, str]:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    WorkflowEngine(db).run(workflow_id)
    db.refresh(workflow_run)
    return {"status": workflow_run.status}
