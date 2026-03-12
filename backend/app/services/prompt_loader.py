from __future__ import annotations

from dataclasses import dataclass

from app.config import get_settings


@dataclass
class PromptBundle:
    claude_polish: str
    humanizer: str
    reviewer_structure: str
    reviewer_character: str
    reviewer_narration: str
    moderator: str


def load_text(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def load_prompts() -> PromptBundle:
    settings = get_settings()
    base = settings.asset_root
    return PromptBundle(
        claude_polish=load_text(f"{base}/prompts/claude_polish.md"),
        humanizer=load_text(f"{base}/prompts/humanizer_zh.md"),
        reviewer_structure=load_text(f"{base}/prompts/reviewers/structure.md"),
        reviewer_character=load_text(f"{base}/prompts/reviewers/character_dialogue.md"),
        reviewer_narration=load_text(f"{base}/prompts/reviewers/narration_ai.md"),
        moderator=load_text(f"{base}/prompts/moderator_codex.md"),
    )
