"""Checks data/exercises.json: unique ids, known vocab, required fields. Exit 1 on errors."""

import json
import sys
from pathlib import Path

EQUIPMENT = {"dumbbells", "ankle_weights", "bands", "kettlebell", "jump_rope", "chair"}
MUSCLES = {"glutes", "legs", "core", "back", "chest", "shoulders", "arms", "full_body", "cardio"}
CATEGORIES = {"strength", "cardio", "core", "mobility"}


def validate(data: dict) -> list[str]:
    errors, seen = [], set()
    for i, e in enumerate(data.get("exercises", [])):
        where = f"#{i} {e.get('id')}"
        for key in ("id", "name", "muscles", "category", "level", "mode", "default", "steps"):
            if not e.get(key):
                errors.append(f"{where}: missing {key}")
        if e.get("id") in seen:
            errors.append(f"{where}: duplicate id")
        seen.add(e.get("id"))
        if not set(e.get("equipment", [])) <= EQUIPMENT or not set(e.get("optional", [])) <= EQUIPMENT:
            errors.append(f"{where}: unknown equipment")
        if not set(e.get("muscles", [])) <= MUSCLES:
            errors.append(f"{where}: unknown muscle")
        if e.get("category") not in CATEGORIES:
            errors.append(f"{where}: unknown category")
        if e.get("mode") not in ("reps", "time"):
            errors.append(f"{where}: mode must be reps|time")
        if e.get("level") not in (1, 2, 3):
            errors.append(f"{where}: level must be 1..3")
        if e.get("impact") not in ("low", "high"):
            errors.append(f"{where}: impact must be low|high")
    return errors


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "data" / "exercises.json"
    errs = validate(json.loads(path.read_text(encoding="utf-8")))
    for err in errs:
        print("ERROR", err)
    print("catalog ok" if not errs else f"{len(errs)} error(s)")
    sys.exit(1 if errs else 0)
