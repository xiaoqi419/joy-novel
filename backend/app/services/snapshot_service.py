from __future__ import annotations

import subprocess
from datetime import datetime, timezone
from pathlib import Path

from app.config import get_settings
from app.schemas import SnapshotInfo


class SnapshotService:
    def __init__(self) -> None:
        self.settings = get_settings()

    def list_snapshots(self, project_id: str, chapter_id: str) -> list[SnapshotInfo]:
        if not self.settings.git_snapshots_enabled:
            return []

        repo_dir = self._repo_dir(project_id)
        if not (repo_dir / ".git").exists():
            return []

        path = f"chapters/{chapter_id}"
        result = subprocess.run(
            [
                self.settings.git_path,
                "log",
                "--pretty=%H|%ct|%s",
                "--",
                path,
            ],
            cwd=repo_dir,
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            return []

        snapshots: list[SnapshotInfo] = []
        for line in result.stdout.splitlines():
            if not line.strip():
                continue
            parts = line.split("|", 2)
            if len(parts) != 3:
                continue
            commit, ts, message = parts
            stage = self._parse_stage(message)
            try:
                timestamp = datetime.fromtimestamp(int(ts), tz=timezone.utc)
            except ValueError:
                timestamp = datetime.now(timezone.utc)
            snapshots.append(
                SnapshotInfo(
                    commit=commit,
                    stage=stage,
                    message=message,
                    timestamp=timestamp,
                )
            )
        return snapshots

    def restore_snapshot(
        self, project_id: str, chapter_id: str, commit: str, stage: str
    ) -> str:
        if not self.settings.git_snapshots_enabled:
            raise ValueError("Git 快照未启用")

        repo_dir = self._repo_dir(project_id)
        if not (repo_dir / ".git").exists():
            raise FileNotFoundError("未找到快照仓库")

        path = f"chapters/{chapter_id}/{stage}.md"
        result = subprocess.run(
            [self.settings.git_path, "show", f"{commit}:{path}"],
            cwd=repo_dir,
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            raise FileNotFoundError("未找到对应快照内容")
        return result.stdout

    def snapshot_content(self, project_id: str, chapter_id: str, stage: str, content: str) -> None:
        if not self.settings.git_snapshots_enabled:
            return

        repo_dir = self._repo_dir(project_id)
        repo_dir.mkdir(parents=True, exist_ok=True)

        git_path = self.settings.git_path
        if not (repo_dir / ".git").exists():
            subprocess.run([git_path, "init"], cwd=repo_dir, capture_output=True, text=True)

        chapter_dir = repo_dir / "chapters" / str(chapter_id)
        chapter_dir.mkdir(parents=True, exist_ok=True)
        file_path = chapter_dir / f"{stage}.md"
        file_path.write_text(content or "", encoding="utf-8")

        relative_path = file_path.relative_to(repo_dir).as_posix()
        subprocess.run([git_path, "add", relative_path], cwd=repo_dir, capture_output=True, text=True)
        commit = subprocess.run(
            [
                git_path,
                "-c",
                "user.name=joy-novel",
                "-c",
                "user.email=joy-novel@local",
                "commit",
                "-m",
                f"{chapter_id} {stage} snapshot",
            ],
            cwd=repo_dir,
            capture_output=True,
            text=True,
        )
        if commit.returncode != 0:
            subprocess.run(
                [
                    git_path,
                    "-c",
                    "user.name=joy-novel",
                    "-c",
                    "user.email=joy-novel@local",
                    "commit",
                    "--allow-empty",
                    "-m",
                    f"{chapter_id} {stage} snapshot",
                ],
                cwd=repo_dir,
                capture_output=True,
                text=True,
            )

    def _repo_dir(self, project_id: str) -> Path:
        return Path(self.settings.workspace_root) / str(project_id)

    def _parse_stage(self, message: str) -> str:
        parts = message.split()
        if len(parts) >= 2 and parts[1].startswith("S"):
            return parts[1]
        return "unknown"
