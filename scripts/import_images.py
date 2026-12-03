"""Brings exercise frames from free-exercise-db (public domain, github.com/yuhonas/free-exercise-db).

Each matched exercise gets 2 frames in frontend/public/ex/<id>/ that the app animates like a GIF.
Matching: `source_id` if set, else exact English name, else a close fuzzy match (reported for review).

    python scripts/import_images.py            # match + download, updates data/exercises.json
    python scripts/import_images.py --dry-run  # only show the matching report
"""

import argparse
import difflib
import json
import urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main"
ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "data" / "exercises.json"
OUT = ROOT / "frontend" / "public" / "ex"


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=30) as r:  # noqa: S310 (fixed https host)
        return r.read()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--cutoff", type=float, default=0.82)
    args = ap.parse_args()

    source = json.loads(fetch(f"{BASE}/dist/exercises.json"))
    by_id = {s["id"]: s for s in source}
    by_name = {s["name"].lower(): s for s in source}
    names = list(by_name)

    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    matched, fuzzy, missing = 0, [], []
    for e in data["exercises"]:
        src = by_id.get(e.get("source_id") or "") or by_name.get(e["name_en"].lower())
        if not src:
            close = difflib.get_close_matches(e["name_en"].lower(), names, n=1, cutoff=args.cutoff)
            if close:
                src = by_name[close[0]]
                fuzzy.append(f"{e['id']}: '{e['name_en']}' -> '{src['name']}'")
        if not src or not src.get("images"):
            missing.append(f"{e['id']} ({e['name_en']})")
            continue
        matched += 1
        e["source_id"] = src["id"]
        if args.dry_run:
            continue
        frames = []
        for n, rel in enumerate(src["images"][:2]):
            target = OUT / e["id"] / f"{n}.jpg"
            target.parent.mkdir(parents=True, exist_ok=True)
            if not target.exists():
                target.write_bytes(fetch(f"{BASE}/exercises/{rel}"))
            frames.append(f"/ex/{e['id']}/{n}.jpg")
        e["images"] = frames

    print(f"matched {matched}/{len(data['exercises'])}")
    for line in fuzzy:
        print("FUZZY  ", line)
    for line in missing:
        print("MISSING", line, "- set source_id by hand or leave without frames")
    if not args.dry_run:
        CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
