from __future__ import annotations

import subprocess
from dataclasses import dataclass

from app.config import get_settings


@dataclass
class CliResult:
    output: str
    logs: str
    returncode: int


def run_codex(prompt: str) -> CliResult:
    settings = get_settings()
    process = subprocess.run(
        [settings.codex_collab_path, "run", prompt, "--content-only"],
        capture_output=True,
        text=True,
        check=False,
    )
    logs = (process.stdout or "") + (process.stderr or "")
    return CliResult(output=process.stdout or "", logs=logs, returncode=process.returncode)
