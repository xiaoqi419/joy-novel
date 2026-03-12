from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import chapter_orm, workflow_orm
from app.schemas import (
    Decision,
    FinalizeRequest,
    SnapshotInfo,
    SnapshotRestore,
    WorkflowRun,
    WorkflowStage,
)
from app.services import codex_client
from app.services.prompt_loader import load_prompts
from app.services.snapshot_service import SnapshotService

router = APIRouter(prefix="/workflows", tags=["workflows"])


@router.get("/{workflow_id}", response_model=WorkflowRun)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)) -> WorkflowRun:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return WorkflowRun.model_validate(workflow_run)


@router.get("/{workflow_id}/stages", response_model=list[WorkflowStage])
def list_stages(workflow_id: str, db: Session = Depends(get_db)) -> list[WorkflowStage]:
    stmt = (
        select(workflow_orm.WorkflowStage)
        .where(workflow_orm.WorkflowStage.workflow_run_id == workflow_id)
        .order_by(workflow_orm.WorkflowStage.started_at.asc().nullslast())
    )
    stages = db.execute(stmt).scalars().all()
    return [WorkflowStage.model_validate(stage) for stage in stages]


@router.get("/{workflow_id}/snapshots", response_model=list[SnapshotInfo])
def list_snapshots(workflow_id: str, db: Session = Depends(get_db)) -> list[SnapshotInfo]:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    service = SnapshotService()
    return service.list_snapshots(workflow_run.project_id, workflow_run.chapter_id)


@router.post("/{workflow_id}/snapshots/restore", response_model=WorkflowStage)
def restore_snapshot(
    workflow_id: str, payload: SnapshotRestore, db: Session = Depends(get_db)
) -> WorkflowStage:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    service = SnapshotService()
    restored_text = service.restore_snapshot(
        workflow_run.project_id, workflow_run.chapter_id, payload.commit, payload.stage
    )

    stage_item = workflow_orm.WorkflowStage(
        workflow_run_id=workflow_run.id,
        stage=f"RESTORE-{payload.stage}",
        status="completed",
        input_text=restored_text,
        output_text=restored_text,
        logs=f"restored:{payload.commit}",
    )
    db.add(stage_item)

    if payload.stage in {"S0", "S1", "S2", "S3", "S4"}:
        chapter = db.get(chapter_orm.Chapter, workflow_run.chapter_id)
        if chapter is not None:
            if payload.stage == "S0":
                chapter.source_text = restored_text
                chapter.latest_text = restored_text
            else:
                chapter.latest_text = restored_text

    db.commit()
    db.refresh(stage_item)
    return WorkflowStage.model_validate(stage_item)


@router.post("/{workflow_id}/decision", response_model=Decision)
def create_decision(workflow_id: str, db: Session = Depends(get_db)) -> Decision:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    chapter = db.get(chapter_orm.Chapter, workflow_run.chapter_id)
    if chapter is None:
        raise HTTPException(status_code=404, detail="Chapter not found")

    stage = (
        db.query(workflow_orm.WorkflowStage)
        .filter(workflow_orm.WorkflowStage.workflow_run_id == workflow_id)
        .filter(workflow_orm.WorkflowStage.stage == "S2")
        .order_by(workflow_orm.WorkflowStage.started_at.desc().nullslast())
        .first()
    )
    polished_text = stage.output_text if stage is not None else chapter.latest_text

    prompts = load_prompts()
    moderator_prompt = f"{prompts.moderator}\n\n润色稿:\n{polished_text}"
    decision_result = codex_client.run_codex(moderator_prompt)

    decision = (
        db.query(workflow_orm.Decision)
        .filter(workflow_orm.Decision.workflow_run_id == workflow_run.id)
        .first()
    )
    if decision is None:
        decision = workflow_orm.Decision(workflow_run_id=workflow_run.id)
        db.add(decision)

    decision.status = "completed" if decision_result.returncode == 0 else "failed"
    decision.scorecard = decision_result.output
    decision.route = ""

    stage_item = workflow_orm.WorkflowStage(
        workflow_run_id=workflow_run.id,
        stage="S3",
        status="completed",
        input_text=polished_text,
        output_text=decision_result.output or "",
        logs=decision_result.logs,
    )
    db.add(stage_item)

    workflow_run.status = "reviewed"
    workflow_run.completed_at = datetime.now(timezone.utc)

    snapshot_service = SnapshotService()
    snapshot_service.snapshot_content(
        workflow_run.project_id,
        chapter.id,
        "S3",
        decision_result.output or "",
    )

    db.commit()
    db.refresh(decision)
    return Decision.model_validate(decision)


@router.post("/{workflow_id}/finalize", response_model=WorkflowStage)
def finalize_workflow(
    workflow_id: str, payload: FinalizeRequest, db: Session = Depends(get_db)
) -> WorkflowStage:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    chapter = db.get(chapter_orm.Chapter, workflow_run.chapter_id)
    if chapter is None:
        raise HTTPException(status_code=404, detail="Chapter not found")

    final_text = payload.final_text
    if final_text is None:
        stage = (
            db.query(workflow_orm.WorkflowStage)
            .filter(workflow_orm.WorkflowStage.workflow_run_id == workflow_id)
            .filter(workflow_orm.WorkflowStage.stage == "S2")
            .order_by(workflow_orm.WorkflowStage.started_at.desc().nullslast())
            .first()
        )
        final_text = stage.output_text if stage is not None else chapter.latest_text

    stage_item = workflow_orm.WorkflowStage(
        workflow_run_id=workflow_run.id,
        stage="S4",
        status="completed",
        input_text=chapter.latest_text,
        output_text=final_text,
        logs="manual-finalize",
        started_at=workflow_run.started_at,
        completed_at=workflow_run.completed_at,
    )
    db.add(stage_item)

    chapter.latest_text = final_text
    workflow_run.status = "completed"
    workflow_run.completed_at = datetime.now(timezone.utc)

    snapshot_service = SnapshotService()
    snapshot_service.snapshot_content(workflow_run.project_id, chapter.id, "S4", final_text)

    db.commit()
    db.refresh(stage_item)
    return WorkflowStage.model_validate(stage_item)
