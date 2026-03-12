from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from pydantic import BaseModel, Field
from pydantic.config import ConfigDict


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class WorkflowRunCreate(BaseModel):
    mutual_review_enabled: bool = True


class WorkflowRun(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    project_id: UUID
    chapter_id: UUID
    status: str = "pending"
    mutual_review_enabled: bool = True
    started_at: datetime | None = None
    completed_at: datetime | None = None


class WorkflowStage(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    workflow_run_id: UUID
    stage: str
    status: str = "pending"
    input_text: str = ""
    output_text: str = ""
    logs: str = ""
    started_at: datetime | None = None
    completed_at: datetime | None = None


class ReviewRound(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    workflow_run_id: UUID
    round_index: int = 1
    round_type: str = "primary"
    status: str = "pending"
    created_at: datetime = Field(default_factory=utc_now)
    completed_at: datetime | None = None


class Review(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    review_round_id: UUID
    reviewer_role: str
    status: str = "pending"
    comments: str = ""
    suggested_text: str = ""
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ReviewUpdate(BaseModel):
    status: str | None = None
    comments: str | None = None
    suggested_text: str | None = None


class Decision(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    workflow_run_id: UUID
    status: str = "pending"
    scorecard: str = ""
    route: str = ""
    created_at: datetime = Field(default_factory=utc_now)


class SnapshotInfo(BaseModel):
    commit: str
    stage: str
    message: str
    timestamp: datetime


class SnapshotRestore(BaseModel):
    commit: str = Field(min_length=6)
    stage: str = "S2"


class FinalizeRequest(BaseModel):
    final_text: str | None = None
