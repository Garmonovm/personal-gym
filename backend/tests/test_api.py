import json
import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import catalog, planner  # noqa: E402
from app.api import Api, User  # noqa: E402
from app.handler import handler, response  # noqa: E402
from app.store import MemoryStore  # noqa: E402

TODAY = date(2026, 12, 3)  # Thursday


class FakeAws:
    def __init__(self):
        self.sent = []

    def presign_put(self, key, ctype):
        return f"https://upload/{key}"

    def send_wish_email(self, wish, email):
        self.sent.append((wish, email))


@pytest.fixture
def api():
    return Api(MemoryStore(), FakeAws(), today=lambda: TODAY)


U = User(sub="s1", email="a@example.com", name="Оля")
OTHER = User(sub="s2", email="b@example.com")
QUIZ = {"goal": "lose_weight", "level": 1, "equipment": ["dumbbells", "ankle_weights"], "daysPerWeek": 3,
        "minutes": 30, "focus": ["glutes"], "limits": []}


def call(api, method, path, body=None, query=None, user=U):
    status, payload = api.handle(user, method, path, query or {}, body)
    assert status == 200, payload
    return payload


def test_catalog_is_valid():
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
    from validate_catalog import validate

    data = json.loads((Path(__file__).resolve().parents[2] / "data" / "exercises.json").read_text())
    assert validate(data) == []


def test_planner_respects_equipment_days_and_limits():
    cat = catalog.load()
    plan = planner.generate({**QUIZ, "equipment": [], "limits": ["knees"], "daysPerWeek": 4}, cat)
    assert len(plan["workouts"]) == 4
    assert [d for d, w in plan["week"].items() if w] == ["mon", "tue", "thu", "fri"]
    for w in plan["workouts"]:
        assert 5 <= len(w["items"]) <= 9
        for it in w["items"]:
            e = cat[it["exerciseId"]]
            assert e["equipment"] == []
            assert e["impact"] == "low"
            assert not (e["knees"] and e["level"] >= 2)


def test_planner_uses_equipment_and_weights():
    plan = planner.generate({**QUIZ, "weights": {"dumbbells": 5}}, catalog.load())
    items = [it for w in plan["workouts"] for it in w["items"]]
    db = [it for it in items if "dumbbells" in catalog.load()[it["exerciseId"]]["equipment"]]
    assert db and all(it["weightKg"] == 5.0 for it in db)
    assert any(catalog.load()[it["exerciseId"]]["category"] == "cardio" for it in items)  # fat-loss finisher


def test_planner_is_deterministic():
    a = planner.generate(QUIZ, catalog.load())
    b = planner.generate(QUIZ, catalog.load())
    assert [[i["exerciseId"] for i in w["items"]] for w in a["workouts"]] == [[i["exerciseId"] for i in w["items"]] for w in b["workouts"]]


def test_generate_plan_and_today(api):
    res = call(api, "POST", "/api/plan/generate", {"answers": QUIZ})
    assert len(res["workouts"]) == 3
    me = call(api, "GET", "/api/me")
    assert me["onboarded"] and me["planMode"] == "auto"
    today = call(api, "GET", "/api/today", query={"date": "2026-11-30"})  # Monday
    assert today["workout"]["id"] == res["week"]["days"]["mon"]
    assert [d["day"] for d in today["week"]][:2] == ["mon", "tue"]
    # regenerate replaces auto workouts, keeps custom ones
    call(api, "POST", "/api/workouts", {"name": "Моя", "items": [{"exerciseId": "plank"}]})
    call(api, "POST", "/api/plan/generate", {"answers": {**QUIZ, "daysPerWeek": 2}})
    names = [w["source"] for w in call(api, "GET", "/api/workouts")]
    assert names.count("auto") == 2 and names.count("custom") == 1


def test_adjust_next_is_used_once(api):
    w = call(api, "POST", "/api/workouts", {"name": "A", "items": [{"exerciseId": "db_row", "sets": 3, "reps": 12, "weightKg": 4}]})
    call(api, "POST", "/api/adjust", {"exerciseId": "db_row", "scope": "next", "values": {"weightKg": 5}})
    resolved = call(api, "GET", f"/api/workouts/{w['id']}")
    assert resolved["items"][0]["weightKg"] == 5 and resolved["items"][0]["override"]
    call(api, "POST", "/api/sessions", {"date": "2099-01-01", "workoutId": w["id"], "startedAt": "2099-01-01T10:00:00+00:00",
                                        "items": [{"exerciseId": "db_row", "sets": [{"reps": 12, "weightKg": 5}]}]})
    again = call(api, "GET", f"/api/workouts/{w['id']}")
    assert again["items"][0]["weightKg"] == 4 and "override" not in again["items"][0]


def test_adjust_all_updates_every_workout(api):
    a = call(api, "POST", "/api/workouts", {"name": "A", "items": [{"exerciseId": "squat", "reps": 10}]})
    b = call(api, "POST", "/api/workouts", {"name": "B", "items": [{"exerciseId": "squat", "reps": 10}, {"exerciseId": "plank"}]})
    res = call(api, "POST", "/api/adjust", {"exerciseId": "squat", "scope": "all", "values": {"reps": 15, "sets": 4}})
    assert res["workoutsChanged"] == 2
    for w in (a, b):
        item = call(api, "GET", f"/api/workouts/{w['id']}")["items"][0]
        assert (item["reps"], item["sets"]) == (15, 4)


def test_custom_exercise_in_workout_and_isolation(api):
    e = call(api, "POST", "/api/exercises/custom", {"name": "Моё упражнение", "mode": "time", "default": 45,
                                                    "images": ["/u/s1/x.jpg", "/u/evil/y.jpg"]})
    assert e["id"].startswith("u_") and e["images"] == ["/u/s1/x.jpg"]
    w = call(api, "POST", "/api/workouts", {"name": "C", "items": [{"exerciseId": e["id"]}]})
    assert w["items"][0]["seconds"] == 45
    status, _ = api.handle(OTHER, "GET", f"/api/workouts/{w['id']}", {}, {})
    assert status == 404
    status, _ = api.handle(OTHER, "POST", "/api/workouts", {}, {"items": [{"exerciseId": e["id"]}]})
    assert status == 400


def test_week_and_delete_workout(api):
    w = call(api, "POST", "/api/workouts", {"name": "A", "items": [{"exerciseId": "plank"}]})
    call(api, "PUT", "/api/week", {"days": {"mon": w["id"], "tue": "nope"}})
    assert call(api, "GET", "/api/week")["days"]["tue"] is None
    call(api, "DELETE", f"/api/workouts/{w['id']}")
    assert call(api, "GET", "/api/week")["days"]["mon"] is None


def test_validation_errors(api):
    assert api.handle(U, "POST", "/api/workouts", {}, {"items": [{"exerciseId": "nope"}]})[0] == 400
    assert api.handle(U, "POST", "/api/adjust", {}, {"exerciseId": "squat", "scope": "x", "values": {"reps": 5}})[0] == 400
    assert api.handle(U, "POST", "/api/adjust", {}, {"exerciseId": "squat", "scope": "all", "values": {"reps": -1}})[0] == 400
    assert api.handle(U, "GET", "/api/nope", {}, {})[0] == 404


def test_wish_and_uploads(api):
    up = call(api, "POST", "/api/uploads", {"kind": "wish", "contentType": "image/jpeg"})
    assert up["key"].startswith("wishes/s1/") and up["publicUrl"] is None
    assert call(api, "POST", "/api/uploads", {"kind": "exercise", "contentType": "image/png"})["publicUrl"].startswith("/u/s1/")
    call(api, "POST", "/api/wishes", {"text": "Добавь планку с подъёмом ноги", "photoKeys": [up["key"]]})
    assert api.aws.sent[0][0]["photoKeys"] == [up["key"]]
    assert api.handle(U, "POST", "/api/wishes", {}, {"text": "x", "photoKeys": ["wishes/other/1.jpg"]})[0] == 400
    assert api.handle(U, "POST", "/api/wishes", {}, {"text": ""})[0] == 400


def test_handler_requires_claims():
    assert handler({"requestContext": {"http": {"method": "GET", "path": "/api/me"}}})["statusCode"] == 401
    assert json.loads(response(200, {"a": "б"})["body"]) == {"a": "б"}
