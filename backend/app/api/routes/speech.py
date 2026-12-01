from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import get_settings
from app.services.speech.groq_whisper import GroqWhisperAdapter


router = APIRouter(prefix="/speech", tags=["Speech Adapter"])


@router.get("/status")
def speech_status():
    adapter = GroqWhisperAdapter()
    settings = get_settings()
    return {
        "backend_stt_available": adapter.is_configured,
        "provider": "groq_whisper",
        "model": settings.GROQ_WHISPER_MODEL,
        "message": (
            "Groq Whisper transcription ready."
            if adapter.is_configured
            else "GROQ_API_KEY not configured; browser Web Speech API and text input remain available."
        ),
    }


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
):
    settings = get_settings()
    allowed_types = {
        "audio/webm",
        "audio/ogg",
        "audio/wav",
        "audio/mpeg",
        "audio/mp4",
        "audio/x-m4a",
    }
    content_type = (file.content_type or "audio/webm").split(";")[0].strip().lower()
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported audio format '{content_type}'.",
        )

    audio_bytes = await file.read()
    if len(audio_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Audio file exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )

    adapter = GroqWhisperAdapter()
    result = await adapter.transcribe(
        audio_bytes=audio_bytes,
        filename=file.filename or "recording.webm",
        mime_type=content_type,
        language_hint=language,
    )
    if not result.available:
        return {
            "available": False,
            "text": "",
            "provider": result.provider,
            "message": result.message,
        }
    return {
        "available": True,
        "text": result.text,
        "language": result.language,
        "provider": result.provider,
        "message": result.message,
    }
