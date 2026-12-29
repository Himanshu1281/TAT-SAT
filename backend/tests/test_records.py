"""Practice recorded offline is counted once, on the day it happened. Uses an in-memory database."""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

mongomock_motor = pytest.importorskip("mongomock_motor")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

NOW = datetime.now(timezone.utc)


def days_ago(days):
    return (NOW - timedelta(days=days)).isoformat().replace("+00:00", "Z")


@pytest.fixture
def phones(monkeypatch):
    """Two signed-in phones, as functions that send a request."""
    import server
    from fastapi.testclient import TestClient

    monkeypatch.setattr(server, "db", mongomock_motor.AsyncMongoMockClient()["test"])
    with TestClient(server.app) as client:
        def phone(user_id):
            client.portal.call(server.db.users.insert_one, {"id": user_id, "identifier": user_id})
            headers = {"Authorization": f"Bearer {server.make_token(user_id)}"}
            return lambda method, path, body=None: client.request(method, f"/api{path}", headers=headers, json=body)

        yield phone("a"), phone("b")


def test_a_repeated_record_counts_once(phones):
    a, _ = phones
    chants = {"mantra": "Om", "count": 54, "client_id": "chant-0001", "at": days_ago(1)}
    for _ in range(2):
        assert a("POST", "/mantra/increment", chants).status_code == 200
    for _ in range(2):  # app versions that send no id
        assert a("POST", "/mantra/increment", {"mantra": "Om", "count": 1}).status_code == 200
    assert a("GET", "/stats/me").json()["mantra_count"] == 56


def test_streak_follows_the_days_of_practice(phones):
    a, _ = phones
    for i, days in enumerate((3, 2, 2, 1, 0, 9)):  # the last one arrives late and out of order
        session = {"meditation_id": "m", "duration_minutes": 10, "client_id": f"session-{i}", "at": days_ago(days)}
        for _ in range(2):
            assert a("POST", "/meditation/complete", session).status_code == 200
    stats = a("GET", "/stats/me").json()
    assert (stats["total_sessions"], stats["total_minutes"], stats["streak"]) == (6, 60, 4)


def test_diary_entry_keeps_its_id_and_time_and_stays_private(phones):
    a, b = phones
    entry = {"content": "hello", "client_id": "diary-0001", "at": days_ago(2), "date": "2026-12-20"}
    for _ in range(2):
        saved = a("POST", "/diary", entry).json()
    assert (saved["id"], saved["date"], saved["created_at"][:10]) == ("diary-0001", "2026-12-20", days_ago(2)[:10])
    b("POST", "/diary", entry)
    a("DELETE", "/diary/diary-0001")
    assert [len(phone("GET", "/diary").json()) for phone in (a, b)] == [0, 1]


def test_a_wrong_phone_clock_is_not_trusted(phones):
    a, _ = phones
    saved = a("POST", "/diary", {"content": "x", "client_id": "diary-0002", "at": "2090-01-01T00:00:00Z"}).json()
    assert datetime.fromisoformat(saved["created_at"]) <= datetime.now(timezone.utc)
