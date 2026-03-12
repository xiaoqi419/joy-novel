from __future__ import annotations

from dataclasses import dataclass

from app.config import get_settings


@dataclass
class RuleBundle:
    novel_style: str
    red_flags: str
    glossary: str


def load_text(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def load_rules() -> RuleBundle:
    settings = get_settings()
    base = settings.asset_root
    return RuleBundle(
        novel_style=load_text(f"{base}/rules/novel_style.md"),
        red_flags=load_text(f"{base}/rules/novel_red_flags.md"),
        glossary=load_text(f"{base}/rules/novel_glossary.yaml"),
    )
