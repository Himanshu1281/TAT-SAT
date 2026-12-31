"""Saving profile details, with the database in memory."""
import asyncio
import sys
from pathlib import Path

import pytest

mongomock_motor = pytest.importorskip("mongomock_motor")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture
def save(monkeypatch):
    import server
    from fastapi.testclient import TestClient

    db = mongomock_motor.AsyncMongoMockClient()["test"]
    monkeypatch.setattr(server, "db", db)
    asyncio.run(db.users.insert_one({"id": "u1", "name": "Asha", "phone": None, "onboarded": False}))
    client, headers = TestClient(server.app), {"Authorization": "Bearer " + server.make_token("u1")}
    return lambda **details: client.put("/api/profile", json=details, headers=headers)


def test_everything_is_saved(save):
    details = {"name": "Asha", "phone": "+919876543210", "age": 28, "gender": "Female", "sex": "Female",
               "state": "Kerala", "nationality": "India"}
    user = save(**details).json()
    assert user["onboarded"] and details.items() <= user.items()


def test_wrong_phone_numbers_are_refused(save):
    for phone in ("9876543210", "+91 98765 43210", "+0123456789", "+123", "call me", "+919876543210\n"):
        assert save(name="Asha", phone=phone).status_code == 422, phone


def test_older_app_can_still_skip(save):
    assert save(name="Asha").json()["onboarded"]


def test_under_13_is_refused(save):
    for age in (0, 1, 12, 121):
        assert save(name="Asha", age=age).status_code == 422, age
    assert save(name="Asha", age=13).json()["age"] == 13


def test_details_can_be_removed(save):
    save(name="Asha", phone="+919876543210", age=28, state="Kerala")
    assert save(name="Asha", phone=None).json()["phone"] == "+919876543210", "older apps send null for not filled in"
    user = save(name="Asha", clear=["phone", "age"]).json()
    assert user["phone"] is None and user["age"] is None and user["state"] == "Kerala"
    assert save(clear=["name"]).status_code == 422


def test_hidden_name_on_the_leaderboard(save):
    import server
    from fastapi.testclient import TestClient

    save(name="Asha", state="Kerala", hide_name=True)
    asyncio.run(server.db.users.insert_one({"id": "u2", "name": "Ravi", "state": "Goa"}))
    for uid in ("u1", "u2"):
        headers = {"Authorization": "Bearer " + server.make_token(uid)}
        TestClient(server.app).post("/api/mantra/increment", json={"count": 108}, headers=headers)

    def names(uid):
        headers = {"Authorization": "Bearer " + server.make_token(uid)}
        rows = TestClient(server.app).get("/api/rank", headers=headers).json()["leaderboard"]
        return {r["user_id"]: (r["name"], r["state"]) for r in rows}

    assert names("u2") == {"u1": ("Seeker", None), "u2": ("Ravi", "Goa")}
    assert names("u1")["u1"] == ("Asha", "Kerala")
    save(hide_name=False)
    assert names("u2")["u1"] == ("Asha", "Kerala")
