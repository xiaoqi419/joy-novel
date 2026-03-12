from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/joy_novel"
    workspace_root: str = "D:/小说/joy-novel-rs/workspaces"
    asset_root: str = "D:/小说/joy-novel-rs"
    claude_cli_path: str = "claude"
    codex_collab_path: str = "codex-collab"
    humanizer_skill: str = "humanizer-zh"
    git_snapshots_enabled: bool = True
    git_path: str = "git"

    class Config:
        env_file = ".env"


@lru_cache

def get_settings() -> Settings:
    return Settings()
