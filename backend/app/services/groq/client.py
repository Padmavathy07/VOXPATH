import asyncio
import json
from typing import Any
import httpx

from app.core.config import get_settings
from app.core.logging import logger


class GroqNotConfiguredError(Exception):
    pass


class GroqRateLimitError(Exception):
    pass


class GroqAPIError(Exception):
    pass


class GroqClient:
    BASE_URL = "https://api.groq.com/openai/v1/chat/completions"

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.GROQ_API_KEY and self.settings.GROQ_API_KEY.strip())

    async def chat_json(
        self,
        messages: list[dict[str, str]],
        temperature: float | None = None,
        max_retries: int = 2,
    ) -> dict[str, Any]:
        if not self.is_configured:
            raise GroqNotConfiguredError(
                "GROQ_API_KEY is not configured in backend/.env."
            )

        headers = {
            "Authorization": f"Bearer {self.settings.GROQ_API_KEY.strip()}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.settings.GROQ_MODEL,
            "messages": messages,
            "temperature": temperature if temperature is not None else self.settings.GROQ_TEMPERATURE,
            "response_format": {"type": "json_object"},
        }

        last_exc: Exception | None = None
        async with httpx.AsyncClient(timeout=self.settings.GROQ_TIMEOUT_SECONDS) as client:
            for attempt in range(max_retries + 1):
                try:
                    resp = await client.post(self.BASE_URL, headers=headers, json=payload)
                    if resp.status_code == 429:
                        retry_after = float(resp.headers.get("Retry-After", "1.5"))
                        if attempt < max_retries:
                            await asyncio.sleep(min(retry_after, 4.0))
                            continue
                        raise GroqRateLimitError("Groq API rate limit exceeded. Please retry shortly.")
                    if resp.status_code == 401:
                        raise GroqAPIError("Groq API rejected the configured GROQ_API_KEY (401 Unauthorized).")
                    if resp.status_code >= 500 and attempt < max_retries:
                        await asyncio.sleep(0.8 * (attempt + 1))
                        continue
                    if resp.status_code >= 400:
                        raise GroqAPIError(f"Groq API returned HTTP {resp.status_code}.")

                    data = resp.json()
                    content = data["choices"][0]["message"]["content"]
                    return json.loads(content)
                except (GroqNotConfiguredError, GroqRateLimitError):
                    raise
                except json.JSONDecodeError as exc:
                    logger.warning("Groq returned non-JSON content: %s", exc)
                    raise GroqAPIError("Groq returned an unexpected non-JSON response.") from exc
                except httpx.TimeoutException as exc:
                    last_exc = exc
                    if attempt < max_retries:
                        await asyncio.sleep(0.5)
                        continue
                    raise GroqAPIError("Groq API request timed out.") from exc
                except httpx.RequestError as exc:
                    last_exc = exc
                    if attempt < max_retries:
                        await asyncio.sleep(0.5)
                        continue
                    raise GroqAPIError("Network error while contacting Groq API.") from exc

        raise GroqAPIError(f"Groq request failed: {last_exc}")
