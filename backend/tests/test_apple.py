"""Unit tests for apple.py. Nothing leaves the machine: Apple's servers are faked."""
import asyncio
import json
import sys
from pathlib import Path

import httpx
import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from apple import APPLE_ID, AppleServices, load_apple_key  # noqa: E402

KEY = ec.generate_private_key(ec.SECP256R1())
PEM = KEY.private_bytes(
    serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
).decode()
ENV = {"APPLE_TEAM_ID": "TEAM", "APPLE_KEY_ID": "KID", "APPLE_PRIVATE_KEY": PEM}


def test_sends_to_iphones_and_reports_only_dead_ones():
    seen = []

    async def apns(request):
        token = request.url.path.rsplit("/", 1)[1]
        signed = request.headers["authorization"].removeprefix("bearer ")
        assert jwt.decode(signed, KEY.public_key(), algorithms=["ES256"])["iss"] == "TEAM"
        assert jwt.get_unverified_header(signed)["kid"] == "KID"
        assert request.headers["apns-topic"] == "com.itatsat.app"
        seen.append((signed, json.loads(request.content)))
        return {
            "gone": httpx.Response(410, json={"reason": "Unregistered"}),
            "bad": httpx.Response(400, json={"reason": "BadDeviceToken"}),
            "busy": httpx.Response(429, json={"reason": "TooManyRequests"}),
        }.get(token, httpx.Response(200))

    apple = AppleServices(load_apple_key(ENV), httpx.MockTransport(apns))
    assert asyncio.run(apple.send(["a", "gone", "bad", "busy"], "Title", "Text", "/qa")) == (1, ["gone", "bad"])
    asyncio.run(apple.send(["a"], "Title", "Text", "/qa"))
    assert len({signed for signed, _ in seen}) == 1  # the signature is reused
    assert seen[0][1]["aps"]["alert"] == {"title": "Title", "body": "Text"}
    assert seen[0][1]["body"] == {"action_url": "/qa"}


def test_ends_sign_in_with_apple():
    calls = []

    async def appleid(request):
        form = dict(httpx.QueryParams(request.content.decode()))
        claims = jwt.decode(form["client_secret"], KEY.public_key(), algorithms=["ES256"], audience=APPLE_ID)
        assert claims["sub"] == form["client_id"] == "com.itatsat.app"
        calls.append(request.url.path)
        if request.url.path == "/auth/token":
            return httpx.Response(200 if form["code"] == "good" else 400, json={"refresh_token": "RT"})
        assert form["token"] == "RT"
        return httpx.Response(200)

    apple = AppleServices(load_apple_key(ENV), httpx.MockTransport(appleid))
    assert asyncio.run(apple.revoke_sign_in("good")) is True
    assert calls == ["/auth/token", "/auth/revoke"]
    assert asyncio.run(apple.revoke_sign_in("used")) is False


def test_stays_off_without_a_usable_key():
    assert load_apple_key({}) is None
    assert load_apple_key({**ENV, "APPLE_PRIVATE_KEY": "nonsense"}) is None
    assert load_apple_key({**ENV, "APPLE_TEAM_ID": ""}) is None
    assert load_apple_key({**ENV, "APPLE_PRIVATE_KEY": PEM.replace("\n", "\\n")}) is not None
    off = AppleServices(None)
    assert asyncio.run(off.send(["a"], "t", "m", "/")) == (0, [])
    assert asyncio.run(off.revoke_sign_in("code")) is False
