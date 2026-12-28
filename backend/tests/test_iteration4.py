"""Google sign-in tests: /api/auth/firebase.

The endpoint tests cover the contract over HTTP. The token tests call the check
directly with tokens signed by a throwaway key, since a real one needs a person
to sign in with Google.
"""
import asyncio
import os
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

PROJECT = "test-project"


class TestFirebaseLoginEndpoint:
    def test_empty_token_returns_400(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/firebase", json={"id_token": ""})
        assert r.status_code == 400, r.text

    def test_missing_token_returns_422(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/firebase", json={})
        assert r.status_code == 422, r.text

    def test_invalid_token_is_rejected(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/firebase", json={"id_token": "not-a-token"})
        assert r.status_code in (401, 503), r.text  # 503 when Firebase is not configured

    def test_old_emergent_login_is_gone(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/emergent-session", json={"session_id": "x"})
        assert r.status_code in (404, 405), r.text


@pytest.fixture(scope="module")
def server():
    os.environ.setdefault("MONGO_URL", "mongodb://localhost:1")
    os.environ.setdefault("DB_NAME", "test")
    os.environ.setdefault("JWT_SECRET", "unit-test-only-secret-that-is-long-enough")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    import server as module
    return module


@pytest.fixture(scope="module")
def key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def login(server, key, monkeypatch):
    """Calls the endpoint with a token made from the given claim changes."""
    jwks = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=key.public_key()))
    monkeypatch.setattr(server, "_firebase_jwks", jwks)
    monkeypatch.setattr(server, "FIREBASE_PROJECT_ID", PROJECT)
    users = {}

    async def find_one(query, _projection=None):
        return next((dict(u) for u in users.values() if all(u.get(k) == v for k, v in query.items())), None)

    async def insert_one(doc):
        users[doc["id"]] = dict(doc)

    async def update_one(query, change):
        users[query["id"]].update(change["$set"])

    monkeypatch.setattr(server, "db", SimpleNamespace(
        users=SimpleNamespace(find_one=find_one, insert_one=insert_one, update_one=update_one)))

    def call(signer=key, **changes):
        now = int(time.time())
        claims = {
            "iss": f"https://securetoken.google.com/{PROJECT}", "aud": PROJECT, "sub": "uid1",
            "iat": now, "exp": now + 3600, "email": "Seeker@Example.com", "email_verified": True,
            "name": "Seeker", "firebase": {"sign_in_provider": "google.com"}, **changes,
        }
        token = jwt.encode(claims, signer, algorithm="RS256", headers={"kid": "k"})
        return asyncio.run(server.firebase_login(server.FirebaseLoginBody(id_token=token)))
    return call


class TestFirebaseToken:
    def test_first_login_creates_user_then_reuses_it(self, server, login):
        first = login()
        assert first["is_new"] is True
        assert first["user"]["email"] == "seeker@example.com"
        assert jwt.decode(first["token"], server.JWT_SECRET, algorithms=["HS256"])["sub"] == first["user"]["id"]
        second = login()
        assert second["is_new"] is False
        assert second["user"]["id"] == first["user"]["id"]

    @pytest.mark.parametrize("changes", [
        {"aud": "someone-elses-project"},
        {"iss": "https://securetoken.google.com/someone-elses-project"},
        {"exp": int(time.time()) - 3600},
        {"email_verified": False},
        {"firebase": {"sign_in_provider": "password"}},
    ])
    def test_bad_claims_are_rejected(self, login, changes):
        with pytest.raises(HTTPException) as e:
            login(**changes)
        assert e.value.status_code == 401

    def test_wrong_signature_is_rejected(self, login):
        with pytest.raises(HTTPException) as e:
            login(signer=rsa.generate_private_key(public_exponent=65537, key_size=2048))
        assert e.value.status_code == 401
