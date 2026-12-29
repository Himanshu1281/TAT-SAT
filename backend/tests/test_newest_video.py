""""Watch latest" while YouTube misbehaves. YouTube is faked and the database is in memory."""
import asyncio
import sys
from pathlib import Path

import httpx
import pytest

mongomock_motor = pytest.importorskip("mongomock_motor")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

FEED = "<entry><yt:videoId>SHORT000001</yt:videoId>/shorts/</entry><entry><yt:videoId>FULL0000001</yt:videoId><title>A &amp; B</title></entry>"
PLANNED = '"canonicalUrl":"https://www.youtube.com/watch?v=PLANNED0001" "isUpcoming":true'
LIVE = '"canonicalUrl":"https://www.youtube.com/watch?v=LIVE0000001" "isLiveNow":true'


@pytest.fixture
def ask(monkeypatch):
    import server

    monkeypatch.setattr(server, "db", mongomock_motor.AsyncMongoMockClient()["test"])
    real = httpx.AsyncClient

    def ask(live=PLANNED, feed=None, videos=None):
        """The server's answer right after a restart. None stands for a page that times out."""
        def youtube(request):
            url = str(request.url)
            if "oembed" in url:
                return httpx.Response(200, json={"title": "From page"})
            text = feed if "feeds" in url else videos if url.endswith("/videos") else live
            if text is None:
                raise httpx.ReadTimeout("slow")
            return httpx.Response(200, text=text) if text else httpx.Response(503)

        monkeypatch.setattr(httpx, "AsyncClient", lambda **k: real(transport=httpx.MockTransport(youtube), **k))
        monkeypatch.setattr(server, "_LIVE_CACHE", {"at": 0.0, "data": None})
        monkeypatch.setattr(server, "_LIVE_LOCK", asyncio.Lock())
        r = asyncio.run(server._scrape_aathman_live())
        assert bool(r["thumbnail"]) == bool(r["video_id"])
        return r["video_id"], r["title"], r["is_live_now"]

    return ask


def test_the_last_video_survives_a_restart(ask):
    assert ask(feed="") == (None, None, False)  # nothing known yet, and never the planned stream
    assert ask(feed=FEED) == ("FULL0000001", "A & B", False)
    assert ask(feed="", videos="") == ("FULL0000001", "A & B", False)
    assert ask() == ("FULL0000001", "A & B", False)
    assert ask(live=None) == ("FULL0000001", "A & B", False)


def test_channel_page_when_the_feeds_fail(ask):
    assert ask(feed="", videos='"videoId":"PAGE0000001"') == ("PAGE0000001", "From page", False)


def test_a_live_stream_comes_first_and_is_not_remembered(ask):
    assert ask(feed=FEED)[0] == "FULL0000001"
    assert ask(live=LIVE)[::2] == ("LIVE0000001", True)
    assert ask()[0] == "FULL0000001"
