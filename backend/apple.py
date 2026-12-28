"""Apple services: iPhone notifications (APNs) and ending Sign in with Apple when an account is deleted.

Both use one key from the Apple Developer site with "Apple Push Notifications service" and
"Sign in with Apple" turned on. Without it, both stay off and everything else keeps working.
"""
import asyncio
import logging
import time
from typing import Optional

import httpx
import jwt as pyjwt
from cryptography.hazmat.primitives.serialization import load_pem_private_key

logger = logging.getLogger(__name__)

APPLE_ID = "https://appleid.apple.com"
APNS = "https://api.push.apple.com"
MAX_PARALLEL_SENDS = 20
# Apple rejects tokens older than 60 minutes, and also ones renewed more often than every 20.
TOKEN_LIFETIME = 45 * 60


def load_apple_key(env) -> Optional[dict]:
    """Read the Apple key from the environment, or return None if it is missing or unusable."""
    key = {
        "team_id": env.get("APPLE_TEAM_ID", "").strip(),
        "key_id": env.get("APPLE_KEY_ID", "").strip(),
        # Some dashboards store line breaks as the two characters \n
        "private_key": env.get("APPLE_PRIVATE_KEY", "").strip().replace("\\n", "\n"),
    }
    if not any(key.values()):
        return None
    key["bundle_id"] = env.get("APPLE_BUNDLE_ID", "").strip() or "com.itatsat.app"
    try:
        load_pem_private_key(key["private_key"].encode(), password=None)
        if key["team_id"] and key["key_id"]:
            return key
    except (ValueError, TypeError):
        pass
    # Never log the values: one of them is a private key.
    logger.error("The APPLE_* settings are incomplete or invalid; iPhone notifications are off")
    return None


class AppleServices:
    def __init__(self, key: Optional[dict], transport: Optional[httpx.AsyncBaseTransport] = None):
        self._key = key
        self._transport = transport
        self._push_token = ""
        self._push_token_at = 0.0

    @property
    def enabled(self) -> bool:
        return self._key is not None

    def _sign(self, claims: dict) -> str:
        now = int(time.time())
        return pyjwt.encode(
            {"iss": self._key["team_id"], "iat": now, **claims},
            self._key["private_key"], algorithm="ES256", headers={"kid": self._key["key_id"]},
        )

    async def send(self, tokens: list, title: str, message: str, action_url: str) -> tuple:
        """Send one notification to each iPhone. Returns (number sent, tokens that no longer exist)."""
        if not self.enabled or not tokens:
            return 0, []
        if time.time() - self._push_token_at > TOKEN_LIFETIME:
            self._push_token = self._sign({})
            self._push_token_at = time.time()
        headers = {
            "authorization": f"bearer {self._push_token}",
            "apns-topic": self._key["bundle_id"],
            "apns-push-type": "alert",
            "apns-priority": "10",
        }
        payload = {
            "aps": {"alert": {"title": title, "body": message}, "sound": "default"},
            # expo-notifications hands the "body" object to the app as the notification's data.
            "body": {"action_url": action_url},
        }
        slots = asyncio.Semaphore(MAX_PARALLEL_SENDS)
        # APNs only speaks HTTP/2
        async with httpx.AsyncClient(timeout=10.0, http2=True, transport=self._transport) as client:

            async def send_one(token: str) -> str:
                async with slots:
                    try:
                        resp = await client.post(f"{APNS}/3/device/{token}", json=payload, headers=headers)
                    except httpx.HTTPError as e:
                        logger.warning(f"iPhone push failed: {type(e).__name__}")
                        return "failed"
                if resp.status_code == 200:
                    return "sent"
                if resp.status_code == 410 or "BadDeviceToken" in resp.text:
                    return "gone"
                logger.warning(f"iPhone push failed: HTTP {resp.status_code} {resp.text[:200]}")
                return "failed"

            results = await asyncio.gather(*(send_one(t) for t in tokens))
        return results.count("sent"), [t for t, r in zip(tokens, results) if r == "gone"]

    async def revoke_sign_in(self, authorization_code: str) -> bool:
        """End the app's Sign in with Apple access, which Apple requires when an account is deleted."""
        if not self.enabled:
            return False
        client = {
            "client_id": self._key["bundle_id"],
            "client_secret": self._sign({
                "exp": int(time.time()) + 300, "aud": APPLE_ID, "sub": self._key["bundle_id"],
            }),
        }
        try:
            async with httpx.AsyncClient(timeout=10.0, transport=self._transport) as http:
                resp = await http.post(f"{APPLE_ID}/auth/token", data={
                    **client, "grant_type": "authorization_code", "code": authorization_code,
                })
                resp.raise_for_status()
                resp = await http.post(f"{APPLE_ID}/auth/revoke", data={
                    **client, "token": resp.json()["refresh_token"], "token_type_hint": "refresh_token",
                })
                resp.raise_for_status()
            return True
        except (httpx.HTTPError, KeyError, ValueError) as e:
            logger.error(f"Ending Sign in with Apple failed: {type(e).__name__}")
            return False
