"""Exercise catalog: packaged next to the code in Lambda, read from data/ in the repo otherwise."""

import json
from functools import lru_cache
from pathlib import Path

_CANDIDATES = [
    Path(__file__).with_name("exercises.json"),
    Path(__file__).resolve().parents[2] / "data" / "exercises.json",
]


@lru_cache(maxsize=1)
def load() -> dict[str, dict]:
    for path in _CANDIDATES:
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            return {e["id"]: e for e in data["exercises"]}
    raise FileNotFoundError("exercises.json not found")
