"""The app is told which version is in the store. No store is contacted."""
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture
def ask(monkeypatch):
    import server
    from fastapi.testclient import TestClient

    client = TestClient(server.app)  # before httpx is faked, as it is built on httpx
    real, calls = httpx.AsyncClient, []

    def store(reply, forget=True):
        def answer(request):
            calls.append(request.url.host)
            return reply

        monkeypatch.setattr(httpx, "AsyncClient", lambda **k: real(transport=httpx.MockTransport(answer), **k))
        if forget:
            server._VERSION_CACHE.clear()
        else:
            server._VERSION_CACHE.update({k: (0.0, a) for k, (_, a) in server._VERSION_CACHE.items()})
        return lambda platform="android": client.get(f"/api/app-version?platform={platform}").json()

    store.calls = calls
    return store


def test_android_version_is_read_once_an_hour(ask):
    app = ask(httpx.Response(200, text='x,[[["1.0.13"]],[[[35]]'))
    assert app() == app() == {"latest": "1.0.13", "url": "https://play.google.com/store/apps/details?id=com.itatsat.app"}
    assert len(ask.calls) == 1


def test_a_failing_store_keeps_the_last_answer(ask):
    assert ask(httpx.Response(200, text='[[["1.0.13"]]'))()["latest"] == "1.0.13"
    assert ask(httpx.Response(503), forget=False)()["latest"] == "1.0.13"
    assert ask(httpx.Response(503))()["latest"] is None
    assert ask(httpx.Response(200, text="page without a version"))()["latest"] is None


def test_iphone(ask):
    found = {"results": [{"version": "1.0.13", "trackViewUrl": "https://apps.apple.com/app/id1"}]}
    assert ask(httpx.Response(200, json=found))("ios") == {"latest": "1.0.13", "url": "https://apps.apple.com/app/id1"}
    assert ask(httpx.Response(200, json={"results": []}))("ios") == {"latest": None, "url": None}
