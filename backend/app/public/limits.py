"""Simple request limit per visitor, kept in memory.

It resets on restart and is separate in each server process. The daily limits kept in the
business's database are the firm protection for cost.
"""

import time
from collections import defaultdict, deque

from fastapi import Request, status

from app.core.exceptions import Vkr36Error

WINDOW = 60.0
_seen: dict[str, deque[float]] = defaultdict(deque)


def visitor_address(request: Request) -> str:
    # Set by our Cloudflare worker, because the backend otherwise sees only the worker's own address.
    given = request.headers.get("X-VKR36-Visitor", "")[:64]
    return given or (request.client.host if request.client else "unknown")


def limit(request: Request, action: str, per_minute: int) -> None:
    now = time.monotonic()
    if len(_seen) > 20_000:
        for key in [k for k, v in _seen.items() if not v or v[-1] < now - WINDOW]:
            del _seen[key]
    times = _seen[f"{action}:{visitor_address(request)}"]
    while times and times[0] < now - WINDOW:
        times.popleft()
    if len(times) >= per_minute:
        raise Vkr36Error(
            "Too many requests. Please wait a minute.",
            code="RATE_LIMIT_EXCEEDED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    times.append(now)
