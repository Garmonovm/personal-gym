"""HTTP API: routing + business logic. Pure Python; AWS calls go through injected `aws` helpers."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable

from . import catalog, planner
from .store import Store

WEEKDAYS = planner.WEEKDAYS
MAX_TEXT = 4000
MAX_PHOTOS = 5
EXERCISE_FIELDS = ("sets", "reps", "seconds", "weightKg", "restSec")


class HttpError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


@dataclass
class User:
    sub: str
    email: str
    name: str = ""

    @property
    def pk(self) -> str:
        return f"USER#{self.sub}"


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _strip(item: dict | None) -> dict | None:
    return {k: v for k, v in item.items() if k not in ("PK", "SK")} if item else None


def _num(value: Any, lo: float, hi: float, field: str, integer: bool = True) -> Any:
    if value is None:
        return None
    try:
        n = int(value) if integer else round(float(value), 2)
    except (TypeError, ValueError):
        raise HttpError(400, f"{field}: нужно число") from None
    if not lo <= n <= hi:
        raise HttpError(400, f"{field}: от {lo} до {hi}")
    return n


def clean_values(v: dict) -> dict:
    out = {}
    if "sets" in v:
        out["sets"] = _num(v["sets"], 1, 20, "sets")
    if "reps" in v:
        out["reps"] = _num(v["reps"], 1, 200, "reps")
    if "seconds" in v:
        out["seconds"] = _num(v["seconds"], 5, 3600, "seconds")
    if "weightKg" in v:
        out["weightKg"] = _num(v["weightKg"], 0, 300, "weightKg", integer=False)
    if "restSec" in v:
        out["restSec"] = _num(v["restSec"], 0, 600, "restSec")
    return out


class Api:
    def __init__(self, store: Store, aws: Any = None, today: Callable[[], date] = date.today):
        self.store, self.aws, self.today = store, aws, today
        self.routes: list[tuple[str, re.Pattern, Callable]] = []
        r = self.route
        r("GET", "/api/me", self.get_me)
        r("PUT", "/api/me", self.put_me)
        r("GET", "/api/exercises/custom", self.list_custom)
        r("POST", "/api/exercises/custom", self.create_custom)
        r("PUT", "/api/exercises/custom/{id}", self.update_custom)
        r("DELETE", "/api/exercises/custom/{id}", self.delete_custom)
        r("GET", "/api/workouts", self.list_workouts)
        r("POST", "/api/workouts", self.create_workout)
        r("GET", "/api/workouts/{id}", self.get_workout)
        r("PUT", "/api/workouts/{id}", self.update_workout)
        r("DELETE", "/api/workouts/{id}", self.delete_workout)
        r("GET", "/api/week", self.get_week)
        r("PUT", "/api/week", self.put_week)
        r("POST", "/api/plan/generate", self.generate_plan)
        r("GET", "/api/today", self.get_today)
        r("POST", "/api/adjust", self.adjust)
        r("GET", "/api/sessions", self.list_sessions)
        r("POST", "/api/sessions", self.create_session)
        r("POST", "/api/uploads", self.create_upload)
        r("POST", "/api/wishes", self.create_wish)

    # --- routing -------------------------------------------------------------
    def route(self, method: str, path: str, fn: Callable) -> None:
        pattern = re.compile("^" + re.sub(r"\{(\w+)\}", r"(?P<\1>[A-Za-z0-9_-]{1,64})", path) + "$")
        self.routes.append((method, pattern, fn))

    def handle(self, user: User, method: str, path: str, query: dict, body: Any) -> tuple[int, Any]:
        try:
            for m, pattern, fn in self.routes:
                match = pattern.match(path)
                if match and m == method:
                    return 200, fn(user, query=query or {}, body=body if body is not None else {}, **match.groupdict())
            raise HttpError(404, "not found")
        except HttpError as e:
            return e.status, {"error": e.message}

    # --- profile -------------------------------------------------------------
    def _profile(self, user: User) -> dict:
        p = self.store.get(user.pk, "PROFILE")
        if not p:
            p = {"PK": user.pk, "SK": "PROFILE", "email": user.email, "name": user.name, "onboarded": False,
                 "planMode": None, "quiz": None, "settings": {"restSec": 45}, "createdAt": now()}
            self.store.put(p)
        return p

    def get_me(self, user, **_):
        return _strip(self._profile(user))

    def put_me(self, user, body, **_):
        p = self._profile(user)
        if "name" in body:
            p["name"] = str(body["name"])[:60]
        if "onboarded" in body:
            p["onboarded"] = bool(body["onboarded"])
        if body.get("planMode") in ("auto", "custom"):
            p["planMode"] = body["planMode"]
        if isinstance(body.get("settings"), dict):
            s = body["settings"]
            p["settings"] = {**p.get("settings", {}), **{k: s[k] for k in ("restSec", "sound", "vibrate") if k in s}}
        self.store.put(p)
        return _strip(p)

    # --- custom exercises ----------------------------------------------------
    def _exercises(self, user: User) -> dict[str, dict]:
        merged = dict(catalog.load())
        for e in self.store.query(user.pk, "EXERCISE#"):
            merged[e["id"]] = _strip(e)
        return merged

    def list_custom(self, user, **_):
        return [_strip(e) for e in self.store.query(user.pk, "EXERCISE#")]

    def _custom_from_body(self, body: dict, eid: str, user: User) -> dict:
        name = str(body.get("name", "")).strip()[:80]
        if not name:
            raise HttpError(400, "Нужно название упражнения")
        mode = body.get("mode") if body.get("mode") in ("reps", "time") else "reps"
        images = [str(i) for i in (body.get("images") or [])[:2] if str(i).startswith(f"/u/{user.sub}/")]
        return {
            "id": eid, "name": name, "name_en": "", "custom": True,
            "equipment": [x for x in body.get("equipment") or [] if isinstance(x, str)][:4], "optional": [],
            "muscles": [x for x in body.get("muscles") or [] if isinstance(x, str)][:4] or ["full_body"],
            "category": body.get("category") if body.get("category") in planner.CATEGORY_ORDER else "strength",
            "level": 1, "mode": mode, "default": _num(body.get("default") or (30 if mode == "time" else 12), 1, 3600, "default"),
            "impact": "low", "knees": False, "back": False, "unilateral": bool(body.get("unilateral")),
            "steps": [str(s)[:300] for s in (body.get("steps") or []) if str(s).strip()][:8],
            "images": images, "source_id": None,
        }

    def create_custom(self, user, body, **_):
        e = self._custom_from_body(body, "u_" + uuid.uuid4().hex[:8], user)
        self.store.put({"PK": user.pk, "SK": f"EXERCISE#{e['id']}", **e})
        return e

    def update_custom(self, user, body, id, **_):
        if not self.store.get(user.pk, f"EXERCISE#{id}"):
            raise HttpError(404, "Упражнение не найдено")
        e = self._custom_from_body(body, id, user)
        self.store.put({"PK": user.pk, "SK": f"EXERCISE#{id}", **e})
        return e

    def delete_custom(self, user, id, **_):
        self.store.delete(user.pk, f"EXERCISE#{id}")
        return {"ok": True}

    # --- workouts ------------------------------------------------------------
    def _clean_items(self, user: User, items: Any) -> list[dict]:
        if not isinstance(items, list) or len(items) > 40:
            raise HttpError(400, "items: список до 40 упражнений")
        known = self._exercises(user)
        out = []
        for it in items:
            ex = known.get(str(it.get("exerciseId")))
            if not ex:
                raise HttpError(400, f"Неизвестное упражнение: {it.get('exerciseId')}")
            v = clean_values(it)
            timed = ex["mode"] == "time"
            out.append({
                "uid": str(it.get("uid") or uuid.uuid4().hex[:8])[:16],
                "exerciseId": ex["id"],
                "sets": v.get("sets") or 3,
                "reps": None if timed else (v.get("reps") or ex["default"]),
                "seconds": (v.get("seconds") or ex["default"]) if timed else None,
                "weightKg": v.get("weightKg"),
                "restSec": v.get("restSec") if v.get("restSec") is not None else 45,
            })
        return out

    def list_workouts(self, user, **_):
        return [_strip(w) for w in self.store.query(user.pk, "WORKOUT#")]

    def _save_workout(self, user: User, w: dict) -> dict:
        w["updatedAt"] = now()
        self.store.put({"PK": user.pk, "SK": f"WORKOUT#{w['id']}", **w})
        return w

    def create_workout(self, user, body, **_):
        name = str(body.get("name", "")).strip()[:60] or "Моя тренировка"
        w = {"id": uuid.uuid4().hex[:10], "name": name, "items": self._clean_items(user, body.get("items", [])),
             "source": "custom", "createdAt": now()}
        return self._save_workout(user, w)

    def _workout(self, user: User, wid: str) -> dict:
        w = self.store.get(user.pk, f"WORKOUT#{wid}")
        if not w:
            raise HttpError(404, "Тренировка не найдена")
        return _strip(w)

    def _resolve(self, user: User, w: dict) -> dict:
        """Applies one-time 'next time' overrides to a workout for display/performing."""
        overrides = {o["exerciseId"]: o for o in self.store.query(user.pk, "NEXT#")}
        for it in w["items"]:
            o = overrides.get(it["exerciseId"])
            if o:
                it.update({k: o[k] for k in EXERCISE_FIELDS if o.get(k) is not None})
                it["override"] = True
        return w

    def get_workout(self, user, id, **_):
        return self._resolve(user, self._workout(user, id))

    def update_workout(self, user, body, id, **_):
        w = self._workout(user, id)
        if "name" in body:
            w["name"] = str(body["name"]).strip()[:60] or w["name"]
        if "items" in body:
            w["items"] = self._clean_items(user, body["items"])
        return self._save_workout(user, w)

    def delete_workout(self, user, id, **_):
        self.store.delete(user.pk, f"WORKOUT#{id}")
        week = self._week(user)
        week["days"] = {d: (None if w == id else w) for d, w in week["days"].items()}
        self.store.put(week)
        return {"ok": True}

    # --- week ----------------------------------------------------------------
    def _week(self, user: User) -> dict:
        return self.store.get(user.pk, "WEEK") or {"PK": user.pk, "SK": "WEEK", "days": {d: None for d in WEEKDAYS}}

    def get_week(self, user, **_):
        return _strip(self._week(user))

    def put_week(self, user, body, **_):
        days = body.get("days") or {}
        ids = {w["id"] for w in self.store.query(user.pk, "WORKOUT#")}
        clean = {d: (days.get(d) if days.get(d) in ids else None) for d in WEEKDAYS}
        week = {"PK": user.pk, "SK": "WEEK", "days": clean}
        self.store.put(week)
        return _strip(week)

    def generate_plan(self, user, body, **_):
        plan = planner.generate(body.get("answers") or {}, catalog.load())
        if body.get("replace", True):
            for w in self.store.query(user.pk, "WORKOUT#"):
                if w.get("source") == "auto":
                    self.store.delete(user.pk, w["SK"])
        for w in plan["workouts"]:
            self._save_workout(user, {**w, "createdAt": now()})
        self.store.put({"PK": user.pk, "SK": "WEEK", "days": plan["week"]})
        p = self._profile(user)
        p.update({"onboarded": True, "planMode": "auto", "quiz": plan["answers"]})
        self.store.put(p)
        return {"workouts": plan["workouts"], "week": {"days": plan["week"]}}

    # --- today ---------------------------------------------------------------
    def get_today(self, user, query, **_):
        try:
            day = date.fromisoformat(query.get("date", "")) if query.get("date") else self.today()
        except ValueError:
            raise HttpError(400, "date: YYYY-MM-DD") from None
        week = self._week(user)["days"]
        workouts = {w["id"]: _strip(w) for w in self.store.query(user.pk, "WORKOUT#")}
        monday = day - timedelta(days=day.weekday())
        done_dates = {s["date"] for s in self.store.query(user.pk, f"SESSION#{monday.isoformat()[:7]}")
                      if monday.isoformat() <= s["date"] <= (monday + timedelta(days=6)).isoformat()}
        if monday.month != (monday + timedelta(days=6)).month:  # week crosses a month
            done_dates |= {s["date"] for s in self.store.query(user.pk, f"SESSION#{(monday + timedelta(days=6)).isoformat()[:7]}")
                           if s["date"] <= (monday + timedelta(days=6)).isoformat()}
        overview = []
        for i, d in enumerate(WEEKDAYS):
            wid = week.get(d)
            dd = (monday + timedelta(days=i)).isoformat()
            overview.append({"day": d, "date": dd, "workoutId": wid if wid in workouts else None,
                             "workoutName": workouts[wid]["name"] if wid in workouts else None, "done": dd in done_dates})
        today_id = week.get(WEEKDAYS[day.weekday()])
        workout = self._resolve(user, workouts[today_id]) if today_id in workouts else None
        sessions = self.store.query(user.pk, "SESSION#")
        planned = sum(1 for o in overview if o["workoutId"])
        return {"date": day.isoformat(), "weekday": WEEKDAYS[day.weekday()], "workout": workout, "week": overview,
                "stats": {"total": len(sessions), "thisWeek": len(done_dates), "plannedThisWeek": planned,
                          "streakWeeks": self._streak(sessions, monday)}}

    @staticmethod
    def _streak(sessions: list[dict], monday: date) -> int:
        weeks = {date.fromisoformat(s["date"]) - timedelta(days=date.fromisoformat(s["date"]).weekday()) for s in sessions}
        streak, cur = 0, monday if monday in weeks else monday - timedelta(days=7)
        while cur in weeks:
            streak, cur = streak + 1, cur - timedelta(days=7)
        return streak

    # --- adjustments ---------------------------------------------------------
    def adjust(self, user, body, **_):
        ex_id = str(body.get("exerciseId", ""))
        if ex_id not in self._exercises(user):
            raise HttpError(400, "Неизвестное упражнение")
        values = clean_values(body.get("values") or {})
        if not values:
            raise HttpError(400, "Нет изменений")
        scope = body.get("scope")
        if scope == "next":
            prev = self.store.get(user.pk, f"NEXT#{ex_id}") or {}
            self.store.put({**prev, "PK": user.pk, "SK": f"NEXT#{ex_id}", "exerciseId": ex_id, **values, "createdAt": now()})
            return {"scope": "next", "exerciseId": ex_id, "values": values}
        if scope == "all":
            changed = 0
            for w in self.store.query(user.pk, "WORKOUT#"):
                hit = False
                for it in w["items"]:
                    if it["exerciseId"] == ex_id:
                        it.update(values)
                        hit = True
                if hit:
                    changed += 1
                    self._save_workout(user, _strip(w))
            self.store.delete(user.pk, f"NEXT#{ex_id}")
            return {"scope": "all", "exerciseId": ex_id, "values": values, "workoutsChanged": changed}
        raise HttpError(400, "scope: next | all")

    # --- sessions ------------------------------------------------------------
    def list_sessions(self, user, query, **_):
        limit = min(int(query.get("limit") or 50), 200)
        sessions = [_strip(s) for s in self.store.query(user.pk, "SESSION#", newest_first=True)]
        if query.get("exerciseId"):
            sessions = [s for s in sessions if any(i["exerciseId"] == query["exerciseId"] for i in s["items"])]
        return sessions[:limit]

    def create_session(self, user, body, **_):
        try:
            day = date.fromisoformat(str(body.get("date")))
        except ValueError:
            raise HttpError(400, "date: YYYY-MM-DD") from None
        items = []
        for it in (body.get("items") or [])[:40]:
            sets = [clean_values(s) for s in (it.get("sets") or [])[:20] if isinstance(s, dict)]
            items.append({"exerciseId": str(it.get("exerciseId"))[:40], "sets": sets})
        volume = sum((s.get("weightKg") or 0) * (s.get("reps") or 0) for it in items for s in it["sets"])
        sid = uuid.uuid4().hex[:8]
        started = str(body.get("startedAt") or now())
        session = {
            "id": sid, "date": day.isoformat(), "workoutId": body.get("workoutId"),
            "workoutName": str(body.get("workoutName") or "")[:60], "startedAt": started, "finishedAt": now(),
            "durationSec": _num(body.get("durationSec") or 0, 0, 6 * 3600, "durationSec"), "items": items,
            "totals": {"sets": sum(len(i["sets"]) for i in items), "volumeKg": round(volume, 1)},
        }
        self.store.put({"PK": user.pk, "SK": f"SESSION#{day.isoformat()}#{sid}", **session})
        # One-time overrides set before this workout started are used up now.
        done = {i["exerciseId"] for i in items}
        for o in self.store.query(user.pk, "NEXT#"):
            if o["exerciseId"] in done and o.get("createdAt", "") < started:
                self.store.delete(user.pk, o["SK"])
        return session

    # --- uploads & wishes ----------------------------------------------------
    def create_upload(self, user, body, **_):
        kind = body.get("kind")
        ctype = body.get("contentType")
        if kind not in ("exercise", "wish") or ctype not in ("image/jpeg", "image/png", "image/webp"):
            raise HttpError(400, "kind: exercise|wish, contentType: image/jpeg|png|webp")
        ext = ctype.split("/")[1].replace("jpeg", "jpg")
        prefix = f"u/{user.sub}" if kind == "exercise" else f"wishes/{user.sub}"
        key = f"{prefix}/{uuid.uuid4().hex}.{ext}"
        return {"key": key, "uploadUrl": self.aws.presign_put(key, ctype), "publicUrl": f"/{key}" if kind == "exercise" else None}

    def create_wish(self, user, body, **_):
        text = str(body.get("text", "")).strip()[:MAX_TEXT]
        keys = [str(k) for k in (body.get("photoKeys") or [])][:MAX_PHOTOS]
        if not text and not keys:
            raise HttpError(400, "Напишите пожелание или добавьте фото")
        if any(not k.startswith(f"wishes/{user.sub}/") for k in keys):
            raise HttpError(400, "Неверный ключ фото")
        wid = uuid.uuid4().hex[:8]
        wish = {"id": wid, "text": text, "photoKeys": keys, "status": "new", "createdAt": now(),
                "author": user.name or user.email.split("@")[0]}
        self.store.put({"PK": "WISH", "SK": f"{wish['createdAt']}#{wid}", "email": user.email, **wish})
        if self.aws:
            self.aws.send_wish_email(wish, user.email)
        return {"id": wid, "status": "sent"}
