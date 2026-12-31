"""Keeps the server light when many people use the app at once."""
import asyncio
import time
from typing import Any, Awaitable, Callable


class SharedContent:
    """Remembers content that is the same for everyone, so that it is not read from the database each time.

    Each server keeps its own copy, so with several servers a change shows everywhere within `keep` seconds.
    Do not change what `get` returns: everyone gets the same object.
    """

    def __init__(self, keep: float = 60.0):
        self._keep = keep
        self._stored: dict = {}  # key -> (time to look again, value)
        self._locks: dict = {}
        self._changes = 0

    async def get(self, key: str, load: Callable[[], Awaitable[Any]]) -> Any:
        until, value = self._stored.get(key, (0.0, None))
        if time.monotonic() < until:
            return value
        # Only one request loads it; the others wait for the result
        async with self._locks.setdefault(key, asyncio.Lock()):
            until, value = self._stored.get(key, (0.0, None))
            if time.monotonic() < until:
                return value
            changes = self._changes
            value = await load()
            if changes == self._changes:  # otherwise it may already be out of date
                self._stored[key] = (time.monotonic() + self._keep, value)
            return value

    def forget(self, key: str) -> None:
        """Call after changing the content in the database."""
        self._changes += 1
        self._stored.pop(key, None)

    def clear(self) -> None:
        self._changes += 1
        self._stored.clear()
        self._locks.clear()


class RateLimit:
    """Counts requests per person in each minute."""

    def __init__(self, per_minute: int):
        self.per_minute = per_minute
        self._minute = 0
        self._counts: dict = {}

    def allows(self, who: str) -> bool:
        minute = int(time.monotonic() // 60)
        if minute != self._minute:
            self._minute, self._counts = minute, {}
        self._counts[who] = self._counts.get(who, 0) + 1
        return self._counts[who] <= self.per_minute
