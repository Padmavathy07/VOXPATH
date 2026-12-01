# Groq AI & Speech Configuration

VOXPATH uses **Groq** exclusively on the Python FastAPI backend for:
- Multilingual conversational intelligence (English, Tamil, and mixed Tanglish)
- Intent classification & follow-up question generation
- Natural-language obstacle report structuring (`/api/ai/structure-report`)
- Optional server-side Whisper transcription (`/api/speech/transcribe`) when browser Web Speech API is unavailable

## Setup Steps

1. Obtain an API key from [https://console.groq.com/](https://console.groq.com/).
2. Open `backend/.env` (never commit this file; it is in `.gitignore`).
3. Set your environment variables:

```env
GROQ_API_KEY=gsk_your_actual_key_here
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_WHISPER_MODEL=whisper-large-v3-turbo
GROQ_TEMPERATURE=0.3
GROQ_TIMEOUT_SECONDS=25
```

## Security & Safety Rules

- **Never** expose `GROQ_API_KEY` in `frontend/` or any `VITE_*` variable.
- All Groq requests pass through `backend/app/services/groq/client.py`, which handles timeouts, rate-limit `Retry-After` headers, and log redaction.
- Post-processing safety rules (`safety_rules.py`) strip absolute safety claims (e.g., `"100% safe"`) and ensure emergency prompts advise dialing local emergency services (112/108).

## Unconfigured / Offline Behavior

If `GROQ_API_KEY` is blank or unreachable:
- `GET /api/health` reports `ai.groq_configured: false`.
- `POST /api/ai/chat` returns `service_status: "unconfigured"` (or `"unavailable"`) with an honest explanation, rule-based intent detection, and real nearby database reports — it never fabricates AI completions or GPS facts.
