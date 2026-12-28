"""Push notifications through Firebase Cloud Messaging (HTTP v1 API)."""
import asyncio
import json
import logging
import time
from typing import Optional

import httpx
import jwt as pyjwt

logger = logging.getLogger(__name__)

TOKEN_URL = "https://oauth2.googleapis.com/token"
SCOPE = "https://www.googleapis.com/auth/firebase.messaging"
MAX_PARALLEL_SENDS = 20


def load_service_account(raw: str) -> Optional[dict]:
    """Parse the service account key from the environment. Push stays off if it is missing or unusable."""
    if not raw.strip():
        return None
    try:
        info = json.loads(raw)
        if all(info[k] for k in ("project_id", "client_email", "private_key")):
            return info
    except (ValueError, KeyError, TypeError):
        pass
    # Never log the value itself: it contains a private key.
    logger.error("FCM_SERVICE_ACCOUNT_JSON is not a valid service account key; push is off")
    return None


class FcmSender:
    def __init__(self, service_account: Optional[dict], transport: Optional[httpx.AsyncBaseTransport] = None):
        self._account = service_account
        self._transport = transport
        self._access_token = ""
        self._expires_at = 0.0
        self._lock = asyncio.Lock()

    @property
    def enabled(self) -> bool:
        return self._account is not None

    async def _authorize(self, client: httpx.AsyncClient) -> str:
        async with self._lock:
            now = time.time()
            if now >= self._expires_at:
                claims = {
                    "iss": self._account["client_email"],
                    "scope": SCOPE,
                    "aud": TOKEN_URL,
                    "iat": int(now),
                    "exp": int(now) + 3600,
                }
                assertion = pyjwt.encode(claims, self._account["private_key"], algorithm="RS256")
                resp = await client.post(TOKEN_URL, data={
                    "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                    "assertion": assertion,
                })
                resp.raise_for_status()
                body = resp.json()
                self._access_token = body["access_token"]
                self._expires_at = now + body.get("expires_in", 3600) - 300
            return self._access_token

    async def send(self, tokens: list, title: str, message: str, action_url: str) -> tuple:
        """Send one notification to each token. Returns (number sent, tokens that no longer exist)."""
        if not self.enabled or not tokens:
            return 0, []
        url = f"https://fcm.googleapis.com/v1/projects/{self._account['project_id']}/messages:send"
        slots = asyncio.Semaphore(MAX_PARALLEL_SENDS)

        async with httpx.AsyncClient(timeout=10.0, transport=self._transport) as client:
            headers = {"Authorization": f"Bearer {await self._authorize(client)}"}

            async def send_one(token: str) -> str:
                payload = {"message": {
                    "token": token,
                    "notification": {"title": title, "body": message},
                    # Read by the app when the notification is tapped (app/_layout.tsx).
                    "data": {"action_url": action_url},
                    "android": {"priority": "HIGH", "notification": {"channel_id": "default"}},
                }}
                async with slots:
                    try:
                        resp = await client.post(url, json=payload, headers=headers)
                    except httpx.HTTPError as e:
                        logger.warning(f"Push failed: {type(e).__name__}")
                        return "failed"
                if resp.status_code == 200:
                    return "sent"
                if resp.status_code == 404 and "UNREGISTERED" in resp.text:
                    return "gone"
                logger.warning(f"Push failed: HTTP {resp.status_code} {resp.text[:300]}")
                return "failed"

            results = await asyncio.gather(*(send_one(t) for t in tokens))
        return results.count("sent"), [t for t, r in zip(tokens, results) if r == "gone"]
