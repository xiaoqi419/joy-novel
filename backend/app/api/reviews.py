from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import workflow_orm
from app.schemas import Decision, Review, ReviewRound, ReviewUpdate
from app.services.claude_client import run_claude
from app.services.prompt_loader import load_prompts
from app.services.review_service import ReviewService, create_review_prompt

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("/workflows/{workflow_id}/rounds", response_model=list[ReviewRound])
def list_rounds(workflow_id: str, db: Session = Depends(get_db)) -> list[ReviewRound]:
    stmt = select(workflow_orm.ReviewRound).where(
        workflow_orm.ReviewRound.workflow_run_id == workflow_id
    )
    rounds = db.execute(stmt).scalars().all()
    return [ReviewRound.model_validate(item) for item in rounds]


@router.get("/rounds/{round_id}/items", response_model=list[Review])
def list_reviews(round_id: str, db: Session = Depends(get_db)) -> list[Review]:
    stmt = select(workflow_orm.Review).where(workflow_orm.Review.review_round_id == round_id)
    reviews = db.execute(stmt).scalars().all()
    return [Review.model_validate(item) for item in reviews]


@router.patch("/items/{review_id}", response_model=Review)
def update_review(review_id: str, payload: ReviewUpdate, db: Session = Depends(get_db)) -> Review:
    review = db.get(workflow_orm.Review, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Review not found")

    data = payload.model_dump(exclude_unset=True)
    if not data:
        return Review.model_validate(review)

    for key, value in data.items():
        setattr(review, key, value)

    review.updated_at = datetime.now(timezone.utc)

    if "status" in data:
        round_item = db.get(workflow_orm.ReviewRound, review.review_round_id)
        if round_item is not None:
            total = (
                db.query(workflow_orm.Review)
                .filter(workflow_orm.Review.review_round_id == round_item.id)
                .count()
            )
            done = (
                db.query(workflow_orm.Review)
                .filter(workflow_orm.Review.review_round_id == round_item.id)
                .filter(workflow_orm.Review.status == "completed")
                .count()
            )
            if total > 0 and total == done:
                round_item.status = "completed"
                round_item.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(review)
    return Review.model_validate(review)

@router.post("/workflows/{workflow_id}/auto", response_model=list[Review])
def auto_review(workflow_id: str, db: Session = Depends(get_db)) -> list[Review]:
    workflow_run = db.get(workflow_orm.WorkflowRun, workflow_id)
    if workflow_run is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    stage = (
        db.query(workflow_orm.WorkflowStage)
        .filter(workflow_orm.WorkflowStage.workflow_run_id == workflow_id)
        .filter(workflow_orm.WorkflowStage.stage == "S2")
        .order_by(workflow_orm.WorkflowStage.started_at.desc().nullslast())
        .first()
    )
    if stage is None:
        raise HTTPException(status_code=404, detail="S2 stage not found")

    round_item = (
        db.query(workflow_orm.ReviewRound)
        .filter(workflow_orm.ReviewRound.workflow_run_id == workflow_id)
        .filter(workflow_orm.ReviewRound.round_type == "primary")
        .order_by(workflow_orm.ReviewRound.round_index.asc())
        .first()
    )
    if round_item is None:
        raise HTTPException(status_code=404, detail="Review round not found")

    reviews = (
        db.query(workflow_orm.Review)
        .filter(workflow_orm.Review.review_round_id == round_item.id)
        .order_by(workflow_orm.Review.created_at.asc())
        .all()
    )
    if not reviews:
        raise HTTPException(status_code=404, detail="Review items not found")

    prompts = load_prompts()
    review_service = ReviewService(db)

    template_map = {
        "structure": prompts.reviewer_structure,
        "character": prompts.reviewer_character,
        "narration": prompts.reviewer_narration,
    }

    updated: list[Review] = []
    for review in reviews:
        template = template_map.get(review.reviewer_role)
        if template is None:
            continue
        prompt = create_review_prompt(template, stage.output_text)
        result = run_claude(prompt)
        review_service.apply_review(
            review,
            comments=result.output or "",
            suggested_text="",
            status="completed" if result.returncode == 0 else "failed",
        )
        updated.append(review)

    if updated and all(item.status == "completed" for item in updated):
        round_item.status = "completed"
        round_item.completed_at = datetime.now(timezone.utc)
        db.commit()

    return [Review.model_validate(item) for item in updated]


@router.get("/workflows/{workflow_id}/decision", response_model=Decision)
def get_decision(workflow_id: str, db: Session = Depends(get_db)) -> Decision:
    decision = (
        db.query(workflow_orm.Decision)
        .filter(workflow_orm.Decision.workflow_run_id == workflow_id)
        .first()
    )
    if decision is None:
        raise HTTPException(status_code=404, detail="Decision not found")
    return Decision.model_validate(decision)
