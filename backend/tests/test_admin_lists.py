"""Search and pages in the admin panel's lists, with the database in memory."""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

mongomock_motor = pytest.importorskip("mongomock_motor")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

START = datetime(2026, 1, 1, tzinfo=timezone.utc)


@pytest.fixture
def ask(monkeypatch):
    import server
    from fastapi.testclient import TestClient

    db = mongomock_motor.AsyncMongoMockClient()["test"]
    monkeypatch.setattr(server, "db", db)
    client = TestClient(server.app)
    monkeypatch.setitem(server.app.dependency_overrides, server.require_admin, lambda: {"id": "admin"})

    async def seed():
        await db.users.insert_many([
            {"id": f"u{i:03}", "name": f"Seeker {i}", "email": f"s{i}@example.com", "phone": f"+9198765432{i:02}", "state": "Goa" if i < 3 else "Kerala",
             "created_at": START + timedelta(days=i)} for i in range(45)
        ])
        # All asked at the same moment, as an import would do
        await db.qa.insert_many([
            {"id": f"q{i:03}", "question": f"Question {i}?", "answer": f"Answer {i}" if i % 2 else None,
             "user_name": "Asha", "created_at": START} for i in range(30)
        ])
        await db.guru_messages.insert_many([
            {"id": f"m{i:03}", "title": f"Message {i}", "body": "Breathe (slowly)", "published_at": START + timedelta(days=i)}
            for i in range(60)
        ])

    import asyncio
    asyncio.run(seed())

    def ask(path, status=200, **params):
        r = client.get(f"/api/admin/{path}", params=params)
        assert r.status_code == status, r.text
        return ([row["id"] for row in r.json()], int(r.headers["X-Total-Count"])) if status == 200 else None

    ask.client, ask.server = client, server
    return ask


def test_pages_are_newest_first_and_complete(ask):
    pages = [ask("users", page=n) for n in (1, 2, 3, 4)]
    assert [len(ids) for ids, _ in pages] == [20, 20, 5, 0]
    assert {total for _, total in pages} == {45}
    assert sum((ids for ids, _ in pages), []) == [f"u{i:03}" for i in reversed(range(45))]


def test_equal_dates_do_not_repeat_or_skip(ask):
    ids = ask("qa", page=1)[0] + ask("qa", page=2)[0]
    assert len(ids) == len(set(ids)) == 30


def test_search(ask):
    assert ask("users", q=" S44@EXAMPLE ") == (["u044"], 1)
    assert ask("users", q="goa")[1] == 3
    assert ask("users", q="kerala", page=3, per_page=20) == (["u004", "u003"], 42)
    assert ask("users", q="+91 98765 43207") == ask("users", q="98765-43207") == (["u007"], 1)
    assert ask("users", q=".*") == ([], 0)  # taken literally
    assert ask("qa", q="answer 7") == (["q007"], 1)
    assert ask("guru-messages", q="(slowly)", per_page=5)[1] == 60  # beyond the 50 the app shows


def test_search_within_unanswered(ask):
    assert ask("qa", only_unanswered=True)[1] == 15
    assert ask("qa", only_unanswered=True, q="question 1")[1] == 5  # 10, 12, 14, 16, 18
    assert ask("qa", only_unanswered=True, q="answer") == ([], 0)


def test_bad_pages_and_strangers_are_refused(ask):
    ask("users", status=422, page=0)
    ask("users", status=422, per_page=1000)
    ask.server.app.dependency_overrides.clear()
    for path in ("users", "qa", "guru-messages"):
        ask(path, status=401)
