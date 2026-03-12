from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import chapter_orm, project_orm
from app.schemas import Chapter, ChapterCreate, ChapterUpdate

router = APIRouter(prefix="/projects/{project_id}/chapters", tags=["chapters"])


@router.post("", response_model=Chapter)
def create_chapter(
    project_id: str, payload: ChapterCreate, db: Session = Depends(get_db)
) -> Chapter:
    project = db.get(project_orm.Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if payload.order is None:
        count = db.query(chapter_orm.Chapter).filter_by(project_id=project_id).count()
        order = count + 1
    else:
        order = payload.order

    chapter = chapter_orm.Chapter(
        project_id=project_id,
        title=payload.title,
        order=order,
        source_text=payload.source_text,
        latest_text=payload.source_text,
    )
    db.add(chapter)
    db.commit()
    db.refresh(chapter)
    return Chapter.model_validate(chapter)


@router.get("", response_model=list[Chapter])
def list_chapters(project_id: str, db: Session = Depends(get_db)) -> list[Chapter]:
    stmt = (
        select(chapter_orm.Chapter)
        .where(chapter_orm.Chapter.project_id == project_id)
        .order_by(chapter_orm.Chapter.order.asc())
    )
    chapters = db.execute(stmt).scalars().all()
    return [Chapter.model_validate(chapter) for chapter in chapters]


@router.get("/{chapter_id}", response_model=Chapter)
def get_chapter(project_id: str, chapter_id: str, db: Session = Depends(get_db)) -> Chapter:
    chapter = db.get(chapter_orm.Chapter, chapter_id)
    if chapter is None or str(chapter.project_id) != project_id:
        raise HTTPException(status_code=404, detail="Chapter not found")
    return Chapter.model_validate(chapter)


@router.patch("/{chapter_id}", response_model=Chapter)
def update_chapter(
    project_id: str, chapter_id: str, payload: ChapterUpdate, db: Session = Depends(get_db)
) -> Chapter:
    chapter = db.get(chapter_orm.Chapter, chapter_id)
    if chapter is None or str(chapter.project_id) != project_id:
        raise HTTPException(status_code=404, detail="Chapter not found")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(chapter, key, value)

    db.commit()
    db.refresh(chapter)
    return Chapter.model_validate(chapter)
