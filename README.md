# VOXPATH – Your Voice. Your Path. Your Independence.

**VOXPATH** is an AI-powered, voice-first inclusive mobility assistant built for blind and visually impaired users, deaf and hard-of-hearing users, elderly travellers, and pedestrians.

## Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Leaflet + OpenStreetMap, Web Speech API (STT/TTS), MediaDevices Camera API, Geolocation API, Vibration API.
- **Backend (`backend/`)**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, bcrypt + PyJWT authentication, sliding-window rate limiting.
- **Database**: SQLite development fallback (`backend/voxpath.db`) with PostgreSQL + PostGIS (`ST_DWithin` / `ST_Distance`) support.
- **AI & Speech**: Groq Chat Completions (`llama-3.3-70b-versatile`) for English / Tamil / Tanglish conversational guidance and report structuring + Groq Whisper (`whisper-large-v3-turbo`) transcription fallback.
- **Live GPS & Pedestrian Navigation**: Browser `watchPosition()` tracking with accuracy circles, turn-by-turn OSRM walking directions, TTS guidance, route progress, and throttled off-route recalculation.
- **Continuous Computer Vision**: Real Ultralytics YOLOv8n (`models/yolov8n.pt`, COCO 80 classes) + ONNX Runtime adapter with confidence threshold slider, resized frame streaming, and per-class alert cooldowns.
- **Routing & GIS**: OpenStreetMap + Leaflet map overlays, Haversine/PostGIS radius & clustering queries, live vs sample report separation, and configurable OSRM pedestrian routing with barrier corridor intersection.

## Quick Setup & Run Commands

### 1. Configure Environment Variables
Review `.env.example` and edit `backend/.env`:
- Add your `GROQ_API_KEY=` for live Groq AI & Whisper transcription (optional; app runs with honest fallback notices if blank).
- Update `SECRET_KEY` before production deployment.

### 2. Backend Setup & Run
```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```
Backend API docs will be available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup & Run
```powershell
cd frontend
npm run dev
```
Open `http://127.0.0.1:5173` in a modern browser.

### 4. Computer Vision Weights
`models/yolov8n.pt` is already downloaded via `models/download_yolo.py`. See [docs/VISION_SETUP.md](docs/VISION_SETUP.md) for custom weights and safety notes.

### 5. Running Tests
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```
```powershell
cd frontend
npm run build
```

## Demo Accounts
- **Traveller (User)**: `user@voxpath.demo` / `VoxUser123!`
- **Administrator**: `admin@voxpath.demo` / `VoxAdmin123!`
- **Guest Mode**: Available directly from onboarding and login without registration.

## Implemented Screens (18)
1. Welcome & Onboarding (`/onboarding`)
2. Accessibility Profile Selection – Visual Assist & Hearing Assist (`/onboarding/profile`)
3. Language & Preference Setup (`/onboarding/preferences`)
4. Personalised Main Dashboard (`/dashboard`)
5. VOX AI Conversational Assistant (`/assistant`)
6. Camera Obstacle AI (`/camera`)
7. Detection Confirmation Screen (`/camera/confirm`)
8. Interactive Accessibility Map (`/map`)
9. Nearby Reports (`/reports/nearby`)
10. Report an Obstacle with AI Structuring (`/reports/new`)
11. Report Details, History & Flagging (`/reports/:reportId`)
12. Accessibility-Aware Route Comparison (`/routes`)
13. Multimodal Notifications (`/notifications`)
14. User Profile & Saved Locations (`/profile`)
15. Accessibility Settings (`/settings`)
16. Login & Registration (`/auth`)
17. Administrator Dashboard (`/admin`)
18. Administrator Report Verification Queue (`/admin/reports`)

## Known Limitations & Safety Notes
- **Pretrained COCO YOLO classes:** The included `yolov8n.pt` detects 80 COCO classes (person, bicycle, car, motorcycle, bus, truck, traffic light, stop sign, bench, etc.). Fine-tuned weights are recommended for pavement-level hazards like potholes or tactile paving; see [docs/VISION_SETUP.md](docs/VISION_SETUP.md).
- **Groq API Key:** Live LLM replies and server-side Whisper transcription require a valid `GROQ_API_KEY` in `backend/.env`; without it, VOXPATH reports `unconfigured` honestly and falls back to rule-based intent classification and local DB lookups.
- **Public OSRM Routing:** Default routing queries `https://router.project-osrm.org`, which requires internet access and does not replace on-the-ground awareness. Absence of reported barriers never guarantees a safe or accessible path.
- **Browser APIs:** Web Speech API recognition and `navigator.vibrate` depend on browser/device support; text input and visual alerts are always provided as fallbacks.

See [docs/GROQ_SETUP.md](docs/GROQ_SETUP.md), [docs/VISION_SETUP.md](docs/VISION_SETUP.md), [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for detailed guides.
