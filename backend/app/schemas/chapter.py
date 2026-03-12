from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from pydantic import BaseModel, Field
from pydantic.config import ConfigDict


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ChapterCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    order: int | None = Field(default=None, ge=1)
    source_text: str = ""


class ChapterUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    order: int | None = Field(default=None, ge=1)
    source_text: str | None = None
    latest_text: str | None = None


class Chapter(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(default_factory=uuid4)
    project_id: UUID
    title: str = Field(min_length=1, max_length=200)
    order: int = Field(ge=1)
    source_text: str = ""
    latest_text: str = ""
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
