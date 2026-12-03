"""Builds a weekly home plan from the onboarding quiz.

The structure follows what popular home-workout apps do: a short warm-up, 4–7 main exercises
(strength first, then core, then a cardio finisher for fat-loss goals), a cool-down stretch,
and a weekly split that depends on how many days a week the person trains.
"""

from __future__ import annotations

import hashlib
import json
import random
import uuid

GOALS = {
    # sets, reps, seconds, rest, cardio exercises per session
    "lose_weight": dict(sets=3, reps=15, seconds=40, rest=30, cardio=2),
    "tone": dict(sets=3, reps=12, seconds=30, rest=45, cardio=1),
    "strength": dict(sets=4, reps=8, seconds=30, rest=90, cardio=0),
    "endurance": dict(sets=3, reps=20, seconds=45, rest=30, cardio=2),
    "mobility": dict(sets=2, reps=12, seconds=40, rest=30, cardio=0),
}
MAIN_COUNT = {20: 4, 30: 5, 45: 7}
WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
SPREAD = {
    1: ["wed"],
    2: ["mon", "thu"],
    3: ["mon", "wed", "fri"],
    4: ["mon", "tue", "thu", "fri"],
    5: ["mon", "tue", "wed", "fri", "sat"],
    6: ["mon", "tue", "wed", "thu", "fri", "sat"],
}
# Day types: name + muscle slots for strength/core exercises (cardio is added by goal).
DAY_TYPES = {
    "full": ("Всё тело", ["legs", "glutes", "back", "chest", "core", "shoulders", "core"]),
    "lower": ("Ноги и ягодицы", ["glutes", "legs", "glutes", "legs", "core", "glutes", "core"]),
    "upper": ("Верх тела и пресс", ["back", "chest", "shoulders", "arms", "core", "back", "core"]),
    "glutes": ("Ягодицы и пресс", ["glutes", "glutes", "legs", "core", "glutes", "core", "core"]),
    "cardio_core": ("Кардио и пресс", ["core", "cardio", "core", "full_body", "core", "cardio", "core"]),
    "mobility": ("Мягкая тренировка", ["core", "back", "glutes", "core", "legs", "back", "core"]),
}
SPLITS = {
    1: ["full"],
    2: ["full", "full"],
    3: ["lower", "upper", "full"],
    4: ["lower", "upper", "glutes", "full"],
    5: ["lower", "upper", "cardio_core", "glutes", "full"],
    6: ["lower", "upper", "cardio_core", "glutes", "upper", "full"],
}
CATEGORY_ORDER = {"mobility": 0, "strength": 1, "core": 2, "cardio": 3}
WARMUPS = ["march", "step_jacks", "cat_cow"]
COOLDOWNS = ["child_pose", "hamstring_stretch", "glute_stretch", "hip_flexor_stretch"]
DEFAULT_WEIGHTS = {"dumbbells": {1: 2, 2: 4, 3: 6}, "ankle_weights": {1: 1, 2: 1.5, 3: 2}, "kettlebell": {1: 6, 2: 8, 3: 12}}


def normalize(answers: dict) -> dict:
    a = dict(answers or {})
    a["goal"] = a.get("goal") if a.get("goal") in GOALS else "tone"
    a["level"] = int(a.get("level") or 1) if int(a.get("level") or 1) in (1, 2, 3) else 1
    a["equipment"] = sorted(set(a.get("equipment") or []))
    a["daysPerWeek"] = min(max(int(a.get("daysPerWeek") or 3), 1), 6)
    a["minutes"] = min(MAIN_COUNT, key=lambda m: abs(m - int(a.get("minutes") or 30)))
    a["focus"] = sorted(set(a.get("focus") or []))
    a["limits"] = sorted(set(a.get("limits") or []))
    return a


def _allowed(e: dict, a: dict) -> bool:
    if not set(e["equipment"]) <= set(a["equipment"]):
        return False
    if e["level"] > a["level"]:
        return False
    limits = set(a["limits"])
    if ("no_jumps" in limits or "knees" in limits) and e["impact"] == "high":
        return False
    if "knees" in limits and e["knees"] and e["level"] >= 2:
        return False
    if "back" in limits and e["back"]:
        return False
    return True


def _weight(e: dict, a: dict) -> float | None:
    for kind in ("dumbbells", "kettlebell", "ankle_weights"):
        if kind in e["equipment"]:
            custom = (a.get("weights") or {}).get(kind)
            return float(custom) if custom else float(DEFAULT_WEIGHTS[kind][a["level"]])
    return None


def _item(e: dict, a: dict, p: dict, *, sets: int | None = None, seconds: int | None = None) -> dict:
    timed = e["mode"] == "time"
    return {
        "uid": uuid.uuid4().hex[:8],
        "exerciseId": e["id"],
        "sets": sets or p["sets"],
        "reps": None if timed else (max(p["reps"], e["default"]) if e["category"] == "core" else p["reps"]),
        "seconds": (seconds or (p["seconds"] if e["category"] != "mobility" else e["default"])) if timed else None,
        "weightKg": _weight(e, a),
        "restSec": p["rest"],
    }


def duration(item: dict, e: dict) -> int:
    """Rough seconds for an item: ~3 s per rep (both sides if unilateral) plus rest."""
    work = item["seconds"] or (item["reps"] or 0) * 3
    return item["sets"] * (work * (2 if e["unilateral"] else 1) + item["restSec"])


def _total(items: list[dict], catalog: dict[str, dict]) -> int:
    return sum(duration(i, catalog[i["exerciseId"]]) for i in items)


def generate(answers: dict, catalog: dict[str, dict]) -> dict:
    a = normalize(answers)
    seed = int(hashlib.sha256(json.dumps(a, sort_keys=True).encode()).hexdigest()[:8], 16)
    rnd = random.Random(seed)
    p = dict(GOALS[a["goal"]])
    if a["level"] == 1:
        p["sets"] = max(p["sets"] - 1, 2)

    pool = [e for e in catalog.values() if _allowed(e, a) and e["category"] != "mobility"]
    use_count: dict[str, int] = {}

    def score(e: dict, slot: str) -> float:
        s = rnd.random()
        s += 2.0 if e["equipment"] else 0.0  # prefer the equipment the person bought
        s += 1.0 if slot in e["muscles"][:1] else 0.0  # primary muscle match
        s -= 1.5 * use_count.get(e["id"], 0)  # variety across the week
        return s

    split = SPLITS[a["daysPerWeek"]] if a["goal"] != "mobility" else ["mobility"] * a["daysPerWeek"]
    main_count = MAIN_COUNT[a["minutes"]]
    workouts, week = [], {d: None for d in WEEKDAYS}
    for n, day_type in enumerate(split):
        name, slots = DAY_TYPES[day_type]
        slots = list(slots)
        if "glutes" in a["focus"]:
            slots.insert(1, "glutes")
        if "core" in a["focus"]:
            slots.insert(2, "core")
        if "arms_back" in a["focus"]:
            slots.insert(2, "back" if n % 2 else "arms")
        warm = next((catalog[w] for w in WARMUPS[n % len(WARMUPS):] + WARMUPS if w in catalog and _allowed(catalog[w], a)), None)
        cardio_n = p["cardio"] if day_type != "cardio_core" else max(p["cardio"], 2)
        strength_n = max(main_count - cardio_n, 2)

        chosen: list[dict] = []
        for slot in slots:
            if len(chosen) >= strength_n:
                break
            cands = [e for e in pool if slot in e["muscles"] and e["category"] in ("strength", "core") and e not in chosen]
            if slot == "cardio":
                cands = [e for e in pool if e["category"] == "cardio" and e not in chosen and e is not warm]
            if cands:
                chosen.append(max(cands, key=lambda e: score(e, slot)))
        cardio = [e for e in pool if e["category"] == "cardio" and e not in chosen and e is not warm]
        for _ in range(min(cardio_n, len(cardio))):
            pick = max(cardio, key=lambda e: score(e, "cardio"))
            chosen.append(pick)
            cardio.remove(pick)
        for e in chosen:
            use_count[e["id"]] = use_count.get(e["id"], 0) + 1
        chosen.sort(key=lambda e: CATEGORY_ORDER[e["category"]])

        cool = catalog.get(COOLDOWNS[n % len(COOLDOWNS)])
        items = []
        if warm:
            items.append(_item(warm, a, p, sets=1, seconds=60) | {"restSec": 15})
        main = [_item(e, a, p) for e in chosen]
        # Fit the time the person chose: drop the last strength/core items while too long.
        while len(main) > 3 and _total(main, catalog) > a["minutes"] * 60:
            core_left = sum(1 for i in main if catalog[i["exerciseId"]]["category"] == "core")
            drop = next((i for i in reversed(main) if catalog[i["exerciseId"]]["category"] == "strength"
                         or (catalog[i["exerciseId"]]["category"] == "core" and core_left > 1)), main[-1])
            main.remove(drop)
        # Too short for the chosen time (beginners get fewer sets): add a set where it fits.
        for i in main:
            if _total(main, catalog) + duration({**i, "sets": 1}, catalog[i["exerciseId"]]) <= a["minutes"] * 60 * 0.9 and i["sets"] < 4:
                i["sets"] += 1
        items += main
        if cool:
            items.append(_item(cool, a, p, sets=1))

        wid = uuid.uuid4().hex[:10]
        same = sum(1 for t in split[:n] if t == day_type)
        title = name if split.count(day_type) == 1 else f"{name} {'АБВГ'[same]}"
        workouts.append({"id": wid, "name": title, "items": items, "source": "auto"})
        week[SPREAD[len(split)][n]] = wid

    return {"answers": a, "workouts": workouts, "week": week}
