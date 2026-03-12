from __future__ import annotations

from fastapi import FastAPI

from app.api import api_router

app = FastAPI(title="Joy Novel Polisher API", version="0.1.0")
app.include_router(api_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
