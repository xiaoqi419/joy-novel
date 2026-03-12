# Backend (FastAPI)

## Setup
```bash
python -m venv .venv
. .venv/Scripts/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Migrations (Alembic)
```bash
alembic -c alembic.ini revision --autogenerate -m "init"
alembic -c alembic.ini upgrade head
```

## API
- GET /api/projects
- POST /api/projects
- GET /api/projects/{project_id}
- PATCH /api/projects/{project_id}
- GET /api/projects/{project_id}/chapters
- POST /api/projects/{project_id}/chapters
- GET /api/projects/{project_id}/chapters/{chapter_id}
- PATCH /api/projects/{project_id}/chapters/{chapter_id}
- POST /api/projects/{project_id}/chapters/{chapter_id}/workflows/run
- GET /api/projects/{project_id}/chapters/{chapter_id}/workflows
- GET /api/workflows/{workflow_id}
- GET /api/workflows/{workflow_id}/stages
- POST /api/workflows/{workflow_id}/execute
- GET /api/workflows/{workflow_id}/snapshots
- POST /api/workflows/{workflow_id}/snapshots/restore
- POST /api/workflows/{workflow_id}/decision
- POST /api/workflows/{workflow_id}/finalize
- GET /api/reviews/workflows/{workflow_id}/rounds
- GET /api/reviews/rounds/{round_id}/items
- PATCH /api/reviews/items/{review_id}
- POST /api/reviews/workflows/{workflow_id}/auto
- GET /api/reviews/workflows/{workflow_id}/decision
