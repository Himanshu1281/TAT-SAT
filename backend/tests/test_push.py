"""Unit tests for push.py. Nothing leaves the machine: Google's servers are faked."""
import asyncio
import json
import sys
from pathlib import Path

import httpx
import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from push import TOKEN_URL, FcmSender, load_service_account  # noqa: E402

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
ACCOUNT = {
    "project_id": "p1",
    "client_email": "push@p1.iam",
    "private_key": KEY.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    ).decode(),
}


class FakeGoogle:
    def __init__(self):
        self.logins = 0
        self.messages = []

    async def __call__(self, request):
        if str(request.url) == TOKEN_URL:
            self.logins += 1
            assertion = dict(httpx.QueryParams(request.content.decode()))["assertion"]
            claims = jwt.decode(assertion, KEY.public_key(), algorithms=["RS256"], audience=TOKEN_URL)
            assert claims["scope"].endswith("firebase.messaging")
            return httpx.Response(200, json={"access_token": "AT", "expires_in": 3600})
        assert str(request.url) == "https://fcm.googleapis.com/v1/projects/p1/messages:send"
        assert request.headers["authorization"] == "Bearer AT"
        message = json.loads(request.content)["message"]
        self.messages.append(message)
        if message["token"] == "gone":
            return httpx.Response(404, json={"error": {"details": [{"errorCode": "UNREGISTERED"}]}})
        if message["token"] == "rejected":
            return httpx.Response(400, json={"error": {"status": "INVALID_ARGUMENT"}})
        if message["token"] == "offline":
            raise httpx.ConnectError("no network")
        return httpx.Response(200, json={"name": "ok"})


def test_counts_sent_and_reports_only_dead_phones():
    google = FakeGoogle()
    sender = FcmSender(ACCOUNT, httpx.MockTransport(google))

    async def run():
        first = await sender.send(["a", "gone", "rejected", "offline", "b"], "Title", "Text", "/qa")
        await sender.send(["a"], "Title", "Text", "/qa")
        return first

    assert asyncio.run(run()) == (2, ["gone"])
    assert google.logins == 1  # the access token is reused
    assert google.messages[0]["notification"] == {"title": "Title", "body": "Text"}
    assert google.messages[0]["data"] == {"action_url": "/qa"}


def test_sends_nothing_without_a_key():
    assert asyncio.run(FcmSender(None).send(["a"], "Title", "Text", "/qa")) == (0, [])


def test_bad_key_turns_push_off_without_logging_it(caplog):
    for raw in ("", "not json SECRET", '{"project_id": "p1"}', "[]", "null"):
        assert load_service_account(raw) is None
    assert "SECRET" not in caplog.text
    assert load_service_account(json.dumps(ACCOUNT)) == ACCOUNT
