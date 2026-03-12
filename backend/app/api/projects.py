from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import project_orm
from app.schemas import Project, ProjectCreate, ProjectUpdate

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", response_model=Project)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)) -> Project:
    project = project_orm.Project(
        name=payload.name, description=payload.description, config={"mutual_review": True}
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return Project.model_validate(project)


@router.get("", response_model=list[Project])
def list_projects(db: Session = Depends(get_db)) -> list[Project]:
    projects = db.query(project_orm.Project).order_by(project_orm.Project.created_at.desc()).all()
    return [Project.model_validate(project) for project in projects]


@router.get("/{project_id}", response_model=Project)
def get_project(project_id: str, db: Session = Depends(get_db)) -> Project:
    project = db.get(project_orm.Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return Project.model_validate(project)


@router.patch("/{project_id}", response_model=Project)
def update_project(
    project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)
) -> Project:
    project = db.get(project_orm.Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(project, key, value)

    db.commit()
    db.refresh(project)
    return Project.model_validate(project)
