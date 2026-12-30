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
