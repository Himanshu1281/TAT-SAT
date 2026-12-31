"""What keeps the server fast with many users. Uses an in-memory database."""
import asyncio
import sys
from pathlib import Path

import pytest

mongomock_motor = pytest.importorskip("mongomock_motor")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from shared import RateLimit, SharedContent  # noqa: E402


@pytest.fixture
def app(monkeypatch):
    """The server before it has started, with people who practised before points were kept with them."""
    import server

    db = mongomock_motor.AsyncMongoMockClient()["test"]
    monkeypatch.setattr(server, "db", db)
    monkeypatch.setattr(server, "ADMIN_EMAILS", {"admin@example.com"})

    async def fill():
        await db.users.insert_many([
            {"id": "a", "name": "Asha", "state": "Kerala", "nationality": "India"},
            {"id": "b", "name": "Ravi", "state": "Goa", "nationality": "India"},
            {"id": "c", "name": "Meera", "state": None, "nationality": "Nepal"},
            {"id": "new", "name": "New", "state": "Kerala", "nationality": "India"},
            {"id": "admin", "name": "Admin", "email": "admin@example.com", "nationality": "India"},
        ])
        await db.sessions.insert_many([
            {"user_id": "a", "duration_minutes": 60}, {"user_id": "a", "duration_minutes": 30},
            {"user_id": "c", "duration_minutes": 600}, {"user_id": "deleted", "duration_minutes": 9000},
        ])
        await db.live_attend.insert_one({"user_id": "b", "session_id": "s"})
        await db.mantras.insert_one({"user_id": "b", "count": 108 * 108})

    asyncio.run(fill())
    return server


@pytest.fixture
def client(app):
    from fastapi.testclient import TestClient

    with TestClient(app.app) as c:
        def call(method, path, who="a", **body):
            return c.request(method, f"/api{path}", headers={"Authorization": f"Bearer {app.make_token(who)}"}, json=body or None)
        call.portal = c.portal
        yield call


def board(client, scope, who="a"):
    rows = client("GET", f"/rank?scope={scope}", who).json()["leaderboard"]
    assert [r["rank"] for r in rows] == list(range(1, len(rows) + 1))
    return [(r["name"], r["points"], r["mins"]) for r in rows]


def test_leaderboard_includes_earlier_practice(client):
    assert board(client, "national") == [("Ravi", 150, 0), ("Asha", 75, 90)]
    assert board(client, "state") == [("Meera", 500, 600), ("Asha", 75, 90)]  # Meera gave no state
    assert board(client, "all") == [("Meera", 500, 600), ("Ravi", 150, 0), ("Asha", 75, 90)]
    assert board(client, "circle") == [("Asha", 75, 90)]
    assert board(client, "national", "new")[-1] == ("New", 0, 0)  # always sees themselves


def test_practice_counts_at_once(client):
    client("POST", "/meditation/complete", meditation_id="m", duration_minutes=120)
    assert board(client, "national")[0] == ("Asha", 175, 210)
    assert client("POST", "/mantra/increment", mantra="Om", count=11664).json()["total"] == 11664
    assert board(client, "national")[0] == ("Asha", 225, 210)
    assert client("GET", "/stats/me").json()["points"] == 225


def test_missed_points_are_put_right(app, client):
    client.portal.call(app.db.sessions.insert_one, {"user_id": "a", "duration_minutes": 600})
    client("GET", "/stats/me")
    assert board(client, "national")[0] == ("Asha", 575, 690)


def test_replies_show_at_once(app, client):
    client.portal.call(app.db.qa.insert_one, {"id": "q", "user_id": "a", "question": "Why?", "answer": None})
    assert "q" not in [x["id"] for x in client("GET", "/qa").json()]
    assert client("POST", "/admin/qa/q/reply", "admin", answer="Because").status_code == 200
    assert "q" in [x["id"] for x in client("GET", "/qa").json()]
    assert client("DELETE", "/account").status_code == 200
    assert "q" not in [x["id"] for x in client("GET", "/qa").json()]
    client("GET", "/guru/messages", "b")
    client("POST", "/admin/guru-messages", "admin", title="New message", body="Text")
    assert client("GET", "/guru/messages", "b").json()[0]["title"] == "New message"


def test_too_many_requests_from_one_person(app, client, monkeypatch):
    monkeypatch.setattr(app, "user_limit", RateLimit(per_minute=3))
    monkeypatch.setattr("shared.time.monotonic", lambda: 1000.0)
    assert [client("GET", "/mood/history").status_code for _ in range(4)] == [200, 200, 200, 429]
    assert client("GET", "/mood/history", "b").status_code == 200


def test_long_sending_does_not_hold_up_the_reply(app, client, monkeypatch):
    batches = []

    class Slow:
        enabled = True

        async def send(self, tokens, *_):
            await asyncio.sleep(0.02)
            batches.append(len(tokens))
            return len(tokens) - 1, tokens[:1]

    monkeypatch.setattr(app, "fcm", Slow())
    client.portal.call(app.db.push_devices.insert_many, [{"token": f"t{i}", "kind": "fcm_token", "user_id": "a"} for i in range(1200)])
    reply = client("POST", "/admin/guru-messages", "admin", title="One", body="Text").json()
    assert batches == [500, 500, 200] and reply["push_sent_to"] == 1197
    assert client.portal.call(app.db.push_devices.count_documents, {}) == 1197
    batches.clear()
    monkeypatch.setattr(app, "PUSH_REPLY_WITHIN", 0.01)
    assert client("POST", "/admin/guru-messages", "admin", title="Two", body="Text").json()["push_sent_to"] is None
    client.portal.call(asyncio.sleep, 0.5)
    assert batches == [500, 500, 197]


def test_shared_content_is_loaded_once():
    async def run():
        shared, loads = SharedContent(), []

        async def load():
            loads.append(1)
            await asyncio.sleep(0.01)
            return len(loads)

        assert await asyncio.gather(*(shared.get("k", load) for _ in range(20))) == [1] * 20
        shared.forget("k")
        assert await shared.get("k", load) == 2
        # Changed while it was being loaded: that copy is not kept
        shared.forget("k")
        slow = asyncio.create_task(shared.get("k", load))
        await asyncio.sleep(0)
        shared.forget("k")
        await slow
        assert await shared.get("k", load) == 4

    asyncio.run(run())
