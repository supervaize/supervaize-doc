#!/usr/bin/env python3
"""Apply Supervaizer 2.0 public renames to doc files (not historical CHANGELOG bodies)."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

SKIP_SUFFIX_PARTS = (
    "upgrade-to-2-0.mdx",
    "CHANGELOG.md",
)

# Longest first
REPLACEMENTS: list[tuple[str, str]] = [
    ("register_v2_surface_handler", "register_surface_handler"),
    ("register_v2_action_handler", "register_action_handler"),
    ("build_v2_agent_registration", "build_agent_registration"),
    ("supervaizer_v2_registration", "registration"),
    ("supervaizer_v2_event_subscribers", "event_subscribers"),
    ("supervaizer_v2_surface_handlers", "surface_handlers"),
    ("supervaizer_v2_action_handlers", "action_handlers"),
    ("register_v2_action", "register_action"),
    ("register_v2_surface", "register_surface"),
    ("@sv_server.v2_surface", "@sv_server.surface"),
    ("@sv_server.v2_action", "@sv_server.action"),
    ("@server.v2_surface", "@server.surface"),
    ("@server.v2_action", "@server.action"),
    ("SupervaizerV2AgentRegistrationContract", "AgentRegistration"),
    ("V2_ACTION_CONTEXT_ASSIGN", "ACTION_CONTEXT_ASSIGN"),
    ("V2ActionRequest", "ActionRequest"),
    ("V2SurfaceRequest", "SurfaceRequest"),
    ("V2ActionDefinition", "ActionDefinition"),
    ("V2SurfaceDefinition", "SurfaceDefinition"),
    ("V2ActionResult", "ActionResult"),
    ("V2AgentMethods", "ActionMethods"),
    ("V2AgentMethod", "ActionMethod"),
    ('"supervaizer.v2.job.refresh_requested"', '"supervaizer.job.refresh_requested"'),
    ('"supervaizer.v2.job.updated"', '"supervaizer.job.updated"'),
    ("supervaizer.v2.job.refresh_requested", "supervaizer.job.refresh_requested"),
    ("supervaizer.v2.job.updated", "supervaizer.job.updated"),
    ("execute_v2_action_method", "execute_action_method"),
    ("v2_method_declarations", "action_method_declarations"),
    ("v2_method_for_action", "action_method_for_action"),
    ("v2_action_ids", "action_ids"),
]


def should_skip(path: Path) -> bool:
    s = path.as_posix()
    if any(part in s for part in SKIP_SUFFIX_PARTS):
        return True
    if "/ref/release_notes" in s:
        return False
    return False


def process_file(path: Path) -> bool:
    text = path.read_text(encoding="utf-8")
    original = text
    for old, new in REPLACEMENTS:
        text = text.replace(old, new)
    if text != original:
        path.write_text(text, encoding="utf-8")
        return True
    return False


def main() -> None:
    changed = 0
    for base in (ROOT / "docs", ROOT / "i18n"):
        if not base.exists():
            continue
        for path in base.rglob("*"):
            if not path.is_file():
                continue
            if path.suffix not in {".md", ".mdx", ".ts"}:
                continue
            if should_skip(path):
                continue
            if process_file(path):
                changed += 1
    print(f"Updated {changed} files")


if __name__ == "__main__":
    main()