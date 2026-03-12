from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import workflow_orm


def create_review_prompt(template: str, text: str) -> str:
    return f"{template}\n\n润色稿:\n{text}"


class ReviewService:
    def __init__(self, db: Session):
        self.db = db

    def create_primary_round(self, workflow_run_id: str) -> workflow_orm.ReviewRound:
        round_item = workflow_orm.ReviewRound(
            workflow_run_id=workflow_run_id,
            round_index=1,
            round_type="primary",
            status="pending",
        )
        self.db.add(round_item)
        self.db.commit()
        self.db.refresh(round_item)

        for role in ["structure", "character", "narration"]:
            self.db.add(
                workflow_orm.Review(
                    review_round_id=round_item.id,
                    reviewer_role=role,
                    status="pending",
                )
            )
        self.db.commit()
        return round_item

    def create_mutual_round(self, workflow_run_id: str, index: int) -> workflow_orm.ReviewRound:
        round_item = workflow_orm.ReviewRound(
            workflow_run_id=workflow_run_id,
            round_index=index,
            round_type="mutual",
            status="pending",
        )
        self.db.add(round_item)
        self.db.commit()
        self.db.refresh(round_item)

        self.db.add(
            workflow_orm.Review(
                review_round_id=round_item.id,
                reviewer_role="mutual",
                status="pending",
            )
        )
        self.db.commit()
        return round_item

    def mark_round_complete(self, round_id: str) -> None:
        round_item = self.db.get(workflow_orm.ReviewRound, round_id)
        if round_item is None:
            return
        round_item.status = "completed"
        round_item.completed_at = datetime.now(timezone.utc)
        self.db.commit()

    def apply_review(
        self,
        review: workflow_orm.Review,
        comments: str,
        suggested_text: str,
        status: str,
    ) -> None:
        review.comments = comments
        review.suggested_text = suggested_text
        review.status = status
        review.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(review)
