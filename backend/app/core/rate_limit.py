from collections import defaultdict, deque
import time
from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int = 30, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return
        now = time.monotonic()
        bucket = self._hits[key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please wait a moment and try again.",
            )
        bucket.append(now)


auth_rate_limiter = SlidingWindowRateLimiter(max_requests=25, window_seconds=60)
ai_rate_limiter = SlidingWindowRateLimiter(max_requests=40, window_seconds=60)
report_rate_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=60)


def rate_limit_auth(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(f"auth:{client}")


def rate_limit_ai(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    ai_rate_limiter.check(f"ai:{client}")


def rate_limit_reports(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    report_rate_limiter.check(f"reports:{client}")
