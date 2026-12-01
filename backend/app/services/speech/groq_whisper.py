import httpx

from app.core.config import get_settings
from app.services.speech.adapter import SpeechToTextAdapter, TranscriptionResult


class GroqWhisperAdapter(SpeechToTextAdapter):
    TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions"

    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.GROQ_API_KEY and self.settings.GROQ_API_KEY.strip())

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        mime_type: str,
        language_hint: str | None = None,
    ) -> TranscriptionResult:
        if not self.is_configured:
            return TranscriptionResult(
                available=False,
                text="",
                language=language_hint,
                provider="groq_whisper",
                message="Groq transcription unavailable: GROQ_API_KEY is not configured. Use browser speech input or text fallback.",
            )

        headers = {"Authorization": f"Bearer {self.settings.GROQ_API_KEY.strip()}"}
        files = {"file": (filename, audio_bytes, mime_type)}
        data: dict[str, str] = {"model": self.settings.GROQ_WHISPER_MODEL}
        if language_hint in {"en", "ta"}:
            data["language"] = language_hint

        try:
            async with httpx.AsyncClient(timeout=self.settings.GROQ_TIMEOUT_SECONDS) as client:
                resp = await client.post(self.TRANSCRIBE_URL, headers=headers, files=files, data=data)
                if resp.status_code >= 400:
                    return TranscriptionResult(
                        available=False,
                        text="",
                        language=language_hint,
                        provider="groq_whisper",
                        message=f"Groq Whisper returned HTTP {resp.status_code}. Please type or retry.",
                    )
                body = resp.json()
                return TranscriptionResult(
                    available=True,
                    text=str(body.get("text", "")).strip(),
                    language=language_hint,
                    provider="groq_whisper",
                    message="Transcription succeeded.",
                )
        except Exception as exc:
            return TranscriptionResult(
                available=False,
                text="",
                language=language_hint,
                provider="groq_whisper",
                message=f"Speech transcription error: {exc}",
            )
