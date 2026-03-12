from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import chapter_orm, workflow_orm
from app.services import claude_client, humanizer_client
from app.services.prompt_loader import load_prompts
from app.services.review_service import ReviewService
from app.services.rule_loader import load_rules
from app.services.snapshot_service import SnapshotService


class WorkflowEngine:
    def __init__(self, db: Session):
        self.db = db

    def run(self, workflow_run_id: str) -> None:
        workflow_run = self.db.get(workflow_orm.WorkflowRun, workflow_run_id)
        if workflow_run is None:
            return

        workflow_run.status = "running"
        workflow_run.started_at = datetime.now(timezone.utc)
        self.db.commit()

        chapter = self.db.get(chapter_orm.Chapter, workflow_run.chapter_id)
        if chapter is None:
            workflow_run.status = "failed"
            workflow_run.completed_at = datetime.now(timezone.utc)
            self.db.commit()
            return

        prompts = load_prompts()
        rules = load_rules()

        snapshot_service = SnapshotService()

        s0_text = chapter.source_text
        self._record_stage(workflow_run.id, "S0", s0_text, s0_text, "")
        snapshot_service.snapshot_content(workflow_run.project_id, chapter.id, "S0", s0_text)

        s1_prompt = (
            f"{prompts.claude_polish}\n\n规则:\n{rules.novel_style}"
            f"\n{rules.red_flags}\n术语表:\n{rules.glossary}\n\n原文:\n{s0_text}"
        )
        s1_result = claude_client.run_claude(s1_prompt)
        s1_text = s1_result.output or s0_text
        self._record_stage(workflow_run.id, "S1", s0_text, s1_text, s1_result.logs)
        snapshot_service.snapshot_content(workflow_run.project_id, chapter.id, "S1", s1_text)

        s2_result = humanizer_client.run_humanizer(s1_text)
        s2_text = s2_result.output or s1_text
        self._record_stage(workflow_run.id, "S2", s1_text, s2_text, s2_result.logs)
        snapshot_service.snapshot_content(workflow_run.project_id, chapter.id, "S2", s2_text)

        chapter.latest_text = s2_text
        self.db.commit()

        review_service = ReviewService(self.db)
        review_service.create_primary_round(str(workflow_run.id))
        if workflow_run.mutual_review_enabled:
            review_service.create_mutual_round(str(workflow_run.id), 2)

        workflow_run.status = "review"
        self.db.commit()


    def _ensure_decision(self, workflow_run_id: str) -> workflow_orm.Decision:
        decision = (
            self.db.query(workflow_orm.Decision)
            .filter(workflow_orm.Decision.workflow_run_id == workflow_run_id)
            .first()
        )
        if decision is None:
            decision = workflow_orm.Decision(workflow_run_id=workflow_run_id)
            self.db.add(decision)
            self.db.commit()
            self.db.refresh(decision)
        return decision

    def _record_stage(self, run_id, stage, input_text, output_text, logs):
        stage_item = workflow_orm.WorkflowStage(
            workflow_run_id=run_id,
            stage=stage,
            status="completed",
            input_text=input_text,
            output_text=output_text,
            logs=logs,
            started_at=datetime.now(timezone.utc),
            completed_at=datetime.now(timezone.utc),
        )
        self.db.add(stage_item)
        self.db.commit()
