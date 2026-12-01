<div align="center">

# VOXPATH

### AI-Powered Voice-First Inclusive Mobility & Accessibility Intelligence Platform

**"Your Voice. Your Path. Your Independence."**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![YOLOv8](https://img.shields.io/badge/Vision-YOLOv8n%20%2B%20ONNX-0F172A?style=flat-square)](https://docs.ultralytics.com/)
[![Groq AI](https://img.shields.io/badge/AI-Groq%20Llama%203.3%20%2B%20Whisper-F55036?style=flat-square)](https://groq.com/)
[![Accessibility](https://img.shields.io/badge/Accessibility-WCAG%202.2%20Aligned-10B981?style=flat-square)](https://www.w3.org/WAI/standards-guidelines/wcag/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](#future-roadmap--license)

</div>

**VOXPATH** is an AI-powered, voice-first inclusive mobility companion built for blind and visually impaired pedestrians, deaf and hard-of-hearing commuters, elderly travellers, and people with mobility restrictions. It unifies real-time camera obstacle detection, community-verified GIS accessibility mapping, barrier-aware pedestrian routing, and multimodal alerts inside an adaptive interface with native support for **English**, **Tamil (தமிழ்)**, and **Tanglish (Tamil-English code-switching)**.

---

## Table of Contents

- [Problem Statement & Societal Impact](#problem-statement--societal-impact)
- [Core Product Modules](#core-product-modules)
- [Accessibility-First Design Modes](#accessibility-first-design-modes)
- [System Architecture & Tech Stack](#system-architecture--tech-stack)
- [Repository Structure](#repository-structure)
- [Getting Started (Local Setup & Installation)](#getting-started-local-setup--installation)
- [Environment Variables Reference](#environment-variables-reference)
- [API Endpoints Overview & Testing](#api-endpoints-overview--testing)
- [Sample Multilingual Voice Flow](#sample-multilingual-voice-flow)
- [Future Roadmap & License](#future-roadmap--license)

---

## Problem Statement & Societal Impact

Conventional navigation platforms are designed primarily for motor vehicles and assume sighted, hearing-abled interaction. They track vehicular traffic and turn geometry, but rarely surface micro-scale pedestrian hazards such as blocked footpaths, dug-up pavement trenches, parked vehicles obstructing curb ramps, temporary construction barriers, or open drains.

| Dimension | Conventional Map Apps | VOXPATH Inclusive Mobility |
| :--- | :--- | :--- |
| **Primary Interaction** | Visual touch menus and text search | **Voice-first conversational flow** in English, Tamil, and Tanglish |
| **Environmental Awareness** | Static road network + vehicular traffic | **Live YOLOv8 camera hazard detection** + community obstacle GIS |
| **Pedestrian Route Intelligence** | Shortest-distance walking polylines | **OSRM walking routes intersected with reported barrier corridors** |
| **Alert Delivery** | Single-channel audio or silent banner | **Multimodal alerts**: SpeechSynthesis TTS, live captions, fixed visual toasts, ARIA live regions, and haptic vibration |
| **Data Transparency** | Unverified POI freshness | Explicit distinction between **live GPS**, **live community reports**, **verified reports**, and **tagged sample demo data** |

### Beneficiaries & Impact Metrics

- **Primary Beneficiaries:** Blind and low-vision pedestrians, deaf and hard-of-hearing travellers, wheelchair/walker users, and elderly commuters navigating dense urban sidewalks.
- **Indirect Beneficiaries:** Caregivers, accessibility auditors, civic volunteers, and municipal public-works teams triaging verified footpath hazards.
- **Pilot & Engineering Quality Targets:**
  - **Voice-First Task Completion:** End-to-end voice query → intent detection → structured hazard report or route comparison without requiring form typing.
  - **Confidence Transparency:** Every vision detection displays real model confidence (`0.0–1.0`) with adjustable threshold (`VISION_CONFIDENCE_THRESHOLD=0.35` default) and zero synthetic detections when weights are unavailable.
  - **Report Lifecycle Integrity:** Community submissions progress transparently through `submitted`, `pending_verification`, `verified`, `resolved`, and `rejected`, alongside duplicate linking (`duplicate_of_id`) and community flagging (`flag_count`).

### Responsible AI & Safety Safeguards

> [!IMPORTANT]
> **Supplementary Mobility Intelligence Only:** VOXPATH provides supplementary situational awareness and community accessibility data. Neither YOLOv8 camera detections nor the absence of reported obstacles on the map can guarantee a hazard-free or accessible walking path. Always prioritize real-world physical cues, cane/guide assistance, and local traffic signals.

- **No Fabricated Facts:** If `GROQ_API_KEY` is unconfigured, `POST /api/ai/chat` honestly returns `service_status: "unconfigured"` with deterministic rule-based intent classification and real database lookups. If camera weights or routing APIs are unreachable, services report `available: false` / unreachable status instead of fabricating detections or ETAs.
- **Safety Post-Processing (`backend/app/services/groq/safety_rules.py`):** Strips absolute safety guarantees (e.g., `"100% safe"`) from AI responses and instructs users to dial local emergency services (`112` / `108`) in emergencies.
- **Privacy by Design:** Camera frames are analyzed transiently in memory and are **never saved to disk** unless the user explicitly confirms a report and opts into image evidence upload; continuous GPS coordinates are not persisted as historical breadcrumb logs.

---

## Core Product Modules

| Module | Purpose | Core Capabilities | Key Implementation |
| :--- | :--- | :--- | :--- |
| **VOX AI** | Multilingual conversational mobility assistant | English / Tamil / Tanglish chat (`llama-3.3-70b-versatile`), Groq Whisper STT fallback (`whisper-large-v3-turbo`), report structuring, conversation history, Web Speech TTS/STT | `backend/app/services/groq/`, `frontend/src/pages/AssistantPage.tsx` |
| **VOX VISION** | Real-time obstacle detection | Ultralytics YOLOv8n (`yolov8n.pt`, 80 COCO classes) + ONNX Runtime adapter, canvas bounding boxes, confidence slider, 10s per-class alert cooldown, confirmation flow to create obstacle reports | `backend/app/services/vision/`, `frontend/src/pages/CameraPage.tsx` |
| **VOX MAP** | Live GPS & GIS accessibility map | `navigator.geolocation.watchPosition()` live tracking with accuracy circle, Leaflet + OpenStreetMap overlays, radius & hotspot cluster queries, live vs. `SAMPLE DATA` toggle | `backend/app/services/maps/`, `frontend/src/pages/MapPage.tsx` |
| **VOX ROUTE** | Barrier-aware pedestrian navigation | Dual pedestrian route comparison via OSRM, reported barrier intersection scoring, turn-by-turn spoken/visual cues, progress projection, and throttled off-route recalculation | `backend/app/services/routing/`, `frontend/src/pages/RouteComparisonPage.tsx`, `frontend/src/utils/geo.ts` |
| **VOX ALERT** | Multimodal hazard & navigation alerting | Preference-independent safety delivery (`alertEngine.ts`), Chrome SpeechSynthesis autoplay unlock, ARIA live announcements, fixed visual banners, and `navigator.vibrate()` haptic patterns | `frontend/src/utils/alertEngine.ts`, `frontend/src/contexts/NotificationContext.tsx`, `frontend/src/hooks/useSpeechOutput.ts` |
| **VOX COMMUNITY** | Crowdsourced reporting & moderation | AI-structured draft review, consented evidence upload, verify/resolve/flag endpoints, duplicate radius detection, admin KPI analytics, and audit trail | `backend/app/services/reports/`, `frontend/src/pages/ReportObstaclePage.tsx`, `frontend/src/pages/AdminReportsPage.tsx` |

### Module Highlights

- **VOX VISION:** Ships with `models/yolov8n.pt` for immediate local inference across 80 COCO object classes (`person`, `bicycle`, `car`, `motorcycle`, `bus`, `truck`, `bench`, `traffic light`, etc.) and supports drop-in custom `.pt` or `.onnx` weights for pavement-level hazards (`pothole`, `construction_materials`, `road_barrier`, `blocked_footpath`, `open_drain`, `stairs`, `ramp`). See [docs/VISION_SETUP.md](docs/VISION_SETUP.md).
- **VOX MAP:** Supports both SQLite development Haversine queries and PostgreSQL + PostGIS spatial queries (`ST_DWithin` / `ST_Distance`), separates real user submissions from seeded Chennai sample reports (`is_sample`), and links nearby matching reports via `duplicate_of_id`.
- **VOX ROUTE:** Distinguishes clearly between **Live GPS origin** and **Manual map-selected origin**, avoids silent hardcoded coordinates, highlights barrier overlap along each candidate walking polyline, and clearly separates verified barriers from unverified community reports or unmapped stretches.

---

## Accessibility-First Design Modes

VOXPATH adapts at both the component and preference-token level (`frontend/src/contexts/PreferencesContext.tsx` & `frontend/src/contexts/ThemeContext.tsx`):

- **Visual Assist Mode:**
  - Voice-first conversational entry (`Talk to VOX AI` primary CTA) and keyboard skip-to-content navigation (`#main-content`).
  - ARIA `polite` and `assertive` live regions (`frontend/src/accessibility/announcer.ts`) paired with configurable `speech_rate`, preferred TTS voice selection, and replay control in the persistent top bar.
  - Adjustable typography (`normal`, `large`, `xlarge`) and optional `.vox-high-contrast` overrides.
- **Hearing Assist Mode:**
  - Persistent high-contrast visual toast banners anchored near the top viewport (`z-50`) for obstacle, navigation, and test alerts.
  - Live speech recognition transcripts, full conversation text logs, and text input alternatives across VOX AI and Report screens.
  - Supplemental tactile alerts via `navigator.vibrate()` (with distinct pulses for `critical`, `warning`, and `info` severities, and honest capability reporting on unsupported desktop browsers).
- **Combined Mode & Adaptive Responsive UI:**
  - **Full-Screen Desktop Bento Workspace:** Persistent `h-16` sticky header with Light/Dark pill switch (`role="switch"`), language selector, replay audio button, and profile/admin controls alongside a collapsible left navigation rail (`md:w-20 lg:w-56`).
  - **Mobile-First Floating Dock (`< 768px`):** `100dvh` + `viewport-fit=cover` safe-area support and a 5-target floating bottom navigation dock (`Home`, `Map`, `Camera`, `Routes`, `More` slide-up drawer) with `>= 52px` touch targets.
  - **Low-Vision Light & Dark Themes:** Warm Alabaster (`#FAF9F6`) light canvas and Deep Charcoal-Slate (`#12161F`) WCAG-compliant dark canvas with subtle radial glows and `@media (prefers-reduced-motion: no-preference)` guards on all ambient/soundwave CSS keyframes.

<details>
<summary><strong>Implemented Frontend Screens (18 Routes + Aliases)</strong></summary>

1. Welcome & Onboarding (`/onboarding`)
2. Accessibility Profile Selection — Visual Assist & Hearing Assist (`/onboarding/profile`)
3. Language & Display Setup (`/onboarding/preferences`)
4. Login, Registration & Guest Entry (`/auth`)
5. Personalised Bento Dashboard (`/dashboard`)
6. VOX AI Conversational Assistant (`/assistant`, alias `/vox-ai`)
7. Camera Obstacle AI (`/camera`)
8. Detection Confirmation to Report (`/camera/confirm`)
9. Interactive GIS Accessibility Map (`/map`)
10. Accessibility-Aware Route Comparison & Live Navigation (`/routes`)
11. Report an Obstacle with AI Structuring (`/reports/new`, alias `/report`)
12. Nearby Accessibility Reports (`/reports/nearby`, alias `/nearby`)
13. Report Details, History, Verify & Flagging (`/reports/:reportId`)
14. Multimodal Alerts & Notification Center (`/notifications`, alias `/alerts`)
15. User Profile & Saved Locations (`/profile`)
16. Accessibility & Alert Settings (`/settings`)
17. Administrator Overview Dashboard (`/admin`)
18. Administrator Report Verification Queue (`/admin/reports`)

</details>

---

## System Architecture & Tech Stack

### End-to-End Architecture

```mermaid
flowchart LR
    subgraph User["User & Browser Sensors"]
        Voice["Microphone & Web Speech STT/TTS"]
        Cam["MediaDevices Camera Stream"]
        GPS["Geolocation watchPosition() & Haptics"]
    end

    subgraph FE["Frontend (React 18 + TypeScript + Vite + Tailwind)"]
        UI["Adaptive Bento UI + Light/Dark Theme"]
        Leaflet["Leaflet + OpenStreetMap GIS Canvas"]
        Alert["alertEngine.ts + NotificationContext"]
    end

    subgraph API["Backend (FastAPI + Pydantic v2 + PyJWT)"]
        Routes["/api/* REST Routers + Rate Limiter"]
        GroqSvc["Groq Adapter (Chat, Intent, Whisper STT)"]
        VisionSvc["YOLOv8n / ONNX Runtime Detector"]
        RouteSvc["OSRM Walking Route & Barrier Corridors"]
        GeoSvc["GIS Radius, Clustering & Report Lifecycle"]
    end

    subgraph Data["Persistence & External Providers"]
        DB["SQLAlchemy + Alembic (SQLite / PostgreSQL + PostGIS)"]
        GroqCloud["Groq API (llama-3.3-70b-versatile / whisper-large-v3-turbo)"]
        OSRM["OSRM Pedestrian Routing Engine"]
    end

    Voice --> UI
    Cam --> UI
    GPS --> Leaflet
    UI --> Alert
    UI -->|REST JSON + FormData| Routes
    Leaflet -->|Geo Queries| Routes
    Routes --> GroqSvc --> GroqCloud
    Routes --> VisionSvc
    Routes --> RouteSvc --> OSRM
    Routes --> GeoSvc --> DB
```

### Verified Tech Stack

| Layer | Technologies & Libraries | Source |
| :--- | :--- | :--- |
| **Frontend Core** | React `18.3.1`, React Router DOM `6.28.0`, TypeScript `5.6.3`, Vite `5.4.10` | [frontend/package.json](frontend/package.json) |
| **UI & Icons** | Tailwind CSS `3.4.14` (`darkMode: 'class'`), PostCSS `10.4.20`, Lucide React `0.454.0` | [frontend/package.json](frontend/package.json) |
| **Maps & Browser APIs** | Leaflet `1.9.4` + OpenStreetMap tiles, Geolocation API, MediaDevices `getUserMedia`, Web Speech API, Vibration API | [frontend/package.json](frontend/package.json) |
| **Backend API** | Python `3.12`, FastAPI `>=0.115.0`, Uvicorn `>=0.30.0`, Pydantic `>=2.7.0`, `pydantic-settings >=2.2.0` | [backend/requirements.txt](backend/requirements.txt) |
| **AI & Speech** | Groq Chat (`llama-3.3-70b-versatile`), Groq Whisper (`whisper-large-v3-turbo`) via `httpx >=0.27.0` | [backend/requirements.txt](backend/requirements.txt) |
| **Computer Vision** | Ultralytics YOLOv8 (`ultralytics >=8.2.0`), ONNX Runtime (`>=1.18.0`), Pillow, NumPy | [backend/requirements.txt](backend/requirements.txt) |
| **Database & Auth** | SQLAlchemy `>=2.0.30`, Alembic `>=1.13.0`, SQLite (dev) / PostgreSQL + PostGIS (`requirements-postgres.txt`), `bcrypt`, `PyJWT` | [backend/requirements.txt](backend/requirements.txt) |
| **Testing** | `pytest >=8.2.0`, `pytest-asyncio >=0.23.6`, `tsc --noEmit && vite build` | [backend/requirements.txt](backend/requirements.txt) |

---

## Repository Structure

```text
VOXPATH/
├── .env.example                        # Root reference template for environment configuration
├── .gitignore
├── README.md
├── docs/
│   ├── DATABASE_SETUP.md               # SQLite, PostgreSQL + PostGIS & seed data guide
│   ├── DEPLOYMENT.md                   # Production hosting, CORS & security checklist
│   ├── GROQ_SETUP.md                   # Groq LLM + Whisper configuration & safety rules
│   └── VISION_SETUP.md                 # YOLOv8n / custom accessibility weights setup
├── models/
│   ├── download_yolo.py                # Script to download yolov8n.pt into models/
│   └── yolov8n.pt                      # Pretrained YOLOv8n weights (80 COCO classes)
├── backend/
│   ├── .env.example                    # Backend environment template
│   ├── alembic.ini                     # Alembic migration configuration
│   ├── requirements.txt                # Core FastAPI, CV, AI & SQLite dependencies
│   ├── requirements-postgres.txt       # Optional PostgreSQL/PostGIS driver additions
│   ├── alembic/                        # Database schema migration scripts
│   ├── app/
│   │   ├── main.py                     # FastAPI app factory, CORS, /uploads mount & lifespan seed
│   │   ├── api/
│   │   │   ├── deps.py                 # Auth, DB session & rate-limiting dependencies
│   │   │   └── routes/                 # admin, ai, auth, health, maps, notifications, reports, routes, speech, users, vision
│   │   ├── core/                       # Settings, JWT security, structured logging, rate limiter
│   │   ├── database/                   # SQLAlchemy engine/session, Base & demo data seeder
│   │   ├── models/                     # User, Report, Detection, Notification & Conversation ORM models
│   │   ├── schemas/                    # Pydantic v2 request/response contracts
│   │   └── services/
│   │       ├── groq/                   # Groq HTTP client, multilingual intent & safety post-processing
│   │       ├── maps/                   # Radius queries & geographic hotspot clustering
│   │       ├── reports/                # Deduplication, evidence upload & moderation transitions
│   │       ├── routing/                # OSRM pedestrian routing & barrier intersection scoring
│   │       ├── speech/                 # Groq Whisper server transcription adapter
│   │       └── vision/                 # Ultralytics YOLOv8 + ONNX Runtime obstacle detector
│   └── tests/                          # 10 pytest integration & unit test suites
└── frontend/
    ├── .env.example                    # Optional VITE_API_BASE_URL for hosted deployments
    ├── index.html                      # Viewport-fit & adaptive Light/Dark base document
    ├── package.json
    ├── tailwind.config.js              # VOXPATH color tokens & class-based dark mode
    ├── vite.config.ts                  # Dev server & /api proxy configuration
    └── src/
        ├── App.tsx                     # Root router (18 screens + route aliases)
        ├── accessibility/              # ARIA live announcer & navigator.vibrate() helper
        ├── components/                 # AppLayout, AmbientBackground, ThemeToggle, SoundwaveButton, MapCanvas, StatusBadge
        ├── contexts/                   # AuthContext, PreferencesContext, LocationContext, NotificationContext, ThemeContext
        ├── hooks/                      # useCamera, useGeolocation, useSpeechInput, useSpeechOutput
        ├── pages/                      # Dashboard, Assistant, Camera, Map, Routes, Report, Nearby, Alerts, Profile, Settings, Onboarding, Admin
        ├── services/                   # Typed fetch API client (api.ts)
        ├── styles/                     # Tailwind CSS, ambient/soundwave keyframes & high-contrast rules
        ├── types/                      # Shared TypeScript interfaces
        └── utils/                      # alertEngine.ts (channel gating/cooldowns) & geo.ts (projection/ETA/step tracking)
```

---

## Getting Started (Local Setup & Installation)

### Prerequisites

- **Node.js** `v18+` and `npm`
- **Python** `3.11` or `3.12` (with `venv`)
- **Git**
- **Groq API Key** *(optional)* — Obtain from [Groq Console](https://console.groq.com/). Without a key, VOXPATH runs cleanly in offline/rule-based fallback mode while continuing to support camera vision, GIS maps, GPS navigation, and reporting.

### Step 1 — Clone the Repository

```bash
git clone https://github.com/Padmavathy07/VOXPATH.git
cd VOXPATH
```

### Step 2 — Backend Setup (FastAPI + YOLOv8)

<details open>
<summary><strong>Windows (PowerShell)</strong></summary>

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Configure environment variables (edit GROQ_API_KEY & SECRET_KEY as needed)
Copy-Item .env.example .env

# Download YOLOv8n weights into models/yolov8n.pt if not already present
python ..\models\download_yolo.py

# Run database migrations and start the API server
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

</details>

<details>
<summary><strong>macOS / Linux (Bash)</strong></summary>

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Configure environment variables (edit GROQ_API_KEY & SECRET_KEY as needed)
cp .env.example .env

# Download YOLOv8n weights into models/yolov8n.pt if not already present
python ../models/download_yolo.py

# Run database migrations and start the API server
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

</details>

Once running, interactive Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

### Step 3 — Frontend Setup (React + Vite)

Open a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in a modern browser (Chrome or Edge recommended for full Web Speech API support; allow Camera, Microphone, and Location permissions when using those features).

### Demo Accounts & Guest Mode

On initial startup (`AUTO_SEED_DEMO_ON_FIRST_INIT=true`), the backend idempotently seeds demo credentials and 8 tagged Chennai sample accessibility reports (`is_sample=true`):

- **Traveller (Standard User):** `user@voxpath.demo` / `VoxUser123!`
- **Administrator (Moderation Queue):** `admin@voxpath.demo` / `VoxAdmin123!`
- **Guest Mode:** Accessible directly from Onboarding or `/auth` without registration.

---

## Environment Variables Reference

Configure backend settings in `backend/.env` (from [backend/.env.example](backend/.env.example) / [.env.example](.env.example)) and optional hosted API URL in `frontend/.env` (from [frontend/.env.example](frontend/.env.example)). **Never commit `.env` files or expose `GROQ_API_KEY` to the frontend.**

### Backend Variables (`backend/.env`)

| Variable | Description | Default / Example Value |
| :--- | :--- | :--- |
| `GROQ_API_KEY` | Secret API key for Groq Chat & Whisper transcription (optional; enables live LLM replies) | `""` *(blank triggers honest fallback)* |
| `GROQ_MODEL` | Groq conversational LLM identifier | `llama-3.3-70b-versatile` |
| `GROQ_WHISPER_MODEL` | Groq Whisper speech-to-text model | `whisper-large-v3-turbo` |
| `GROQ_TEMPERATURE` | Sampling temperature for Groq chat completions | `0.3` |
| `GROQ_TIMEOUT_SECONDS` | HTTP timeout in seconds for Groq API calls | `25` |
| `DATABASE_URL` | SQLAlchemy connection string (SQLite default or PostgreSQL + PostGIS) | `sqlite:///./voxpath.db` |
| `AUTO_SEED_DEMO_ON_FIRST_INIT` | Seed demo user/admin accounts & sample Chennai reports on first run | `true` |
| `SECRET_KEY` | JWT signing secret (**must be replaced** with a strong random string in production) | `change-me-in-production-use-a-long-random-string` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `RATE_LIMIT_ENABLED` | Enable sliding-window rate limiting on auth & AI endpoints | `true` |
| `ROUTING_PROVIDER` | Pedestrian routing backend identifier | `osrm` |
| `ROUTING_API_URL` | Base URL for the OSRM routing server | `https://router.project-osrm.org` |
| `ROUTING_API_KEY` | Optional API key when using an authenticated custom routing server | `""` |
| `MAP_PROVIDER_KEY` | Optional key for custom tile/map providers (unused with OpenStreetMap default) | `""` |
| `VISION_MODEL_PATH` | Path to `.pt` or `.onnx` YOLO weights relative to `backend/` | `../models/yolov8n.pt` |
| `VISION_CONFIDENCE_THRESHOLD` | Minimum confidence required to emit a detection | `0.35` |
| `VISION_IOU_THRESHOLD` | Non-maximum suppression IoU overlap threshold | `0.45` |
| `UPLOAD_DIR` | Directory for consented report evidence images | `./uploads` |
| `MAX_UPLOAD_MB` | Maximum image upload size in megabytes | `5` |

### Frontend Variables (`frontend/.env`)

| Variable | Description | Default / Example Value |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Optional remote backend URL for hosted deployments (leave blank locally to use Vite's `/api` proxy) | `""` *(e.g. `https://voxpath-api.onrender.com`)* |

---

## API Endpoints Overview & Testing

All backend endpoints are mounted under `/api` in [backend/app/main.py](backend/app/main.py).

| Domain | Method & Endpoint | Purpose |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Inspect database status, `ai.groq_configured`, YOLO vision readiness, and routing connectivity |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | JWT user registration, bcrypt verification, logout, and current session profile |
| **Preferences & Profile** | `GET /api/users/preferences`, `PUT /api/users/preferences`, `GET/POST/DELETE /api/users/saved-locations`, `DELETE /api/users/me` | Persist Visual/Hearing Assist flags, language, speech rate, alert categories, and saved places |
| **VOX AI** | `POST /api/ai/chat`, `POST /api/ai/intent`, `POST /api/ai/structure-report`, `GET /api/ai/conversations` | Multilingual chat with safety rules, rule-based/LLM intent detection, and draft hazard extraction |
| **Speech** | `GET /api/speech/status`, `POST /api/speech/transcribe` | Check Whisper availability and transcribe uploaded audio clips |
| **VOX Vision** | `GET /api/vision/status`, `POST /api/vision/detect`, `POST /api/vision/detections/{id}/dismiss` | Report loaded YOLO weights/classes, run frame object detection, and dismiss logged detections |
| **Reports** | `POST /api/reports`, `GET /api/reports`, `GET/PATCH /api/reports/{id}`, `POST /api/reports/{id}/verify`, `resolve`, `flag`, `evidence` | Submit, update, duplicate-link, verify/resolve/flag accessibility reports and attach consented images |
| **GIS Map** | `GET /api/map/reports`, `GET /api/map/nearby`, `GET /api/map/clusters` | Bounding-box, Haversine/PostGIS radius search, and spatial hotspot cluster aggregation |
| **Routes** | `POST /api/routes/compare` | Compare candidate OSRM pedestrian routes scored against nearby reported barriers |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/{id}/read` | Retrieve persisted user alerts and mark items as read |
| **Admin** | `GET /api/admin/dashboard`, `GET /api/admin/reports`, `PATCH /api/admin/reports/{id}/status`, `GET /api/admin/logs` | Role-gated analytics KPIs, verification moderation queue, and audit logs |

### Running Automated Tests & Production Builds

**Backend test suite (`backend/tests/`):**

```bash
cd backend
pytest -v
```

*(Covers `test_health.py`, `test_auth.py`, `test_preferences.py`, `test_ai_groq.py`, `test_vision.py`, `test_reports.py`, `test_maps_geo.py`, `test_routes.py`, `test_admin_rbac.py`, and `test_persistence_and_seeding.py`.)*

**Frontend type-check & production bundle:**

```bash
cd frontend
npm run build
```

For deeper configuration references, see:
- [docs/GROQ_SETUP.md](docs/GROQ_SETUP.md) — Groq API keys, safety rules, and fallback behavior
- [docs/VISION_SETUP.md](docs/VISION_SETUP.md) — YOLOv8n setup and custom accessibility model weights
- [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md) — Alembic migrations, PostGIS setup, and seeding
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Hosted backend/frontend deployment guide

---

## Sample Multilingual Voice Flow

VOXPATH detects language switches automatically across **English**, **Tamil**, and **Tanglish** while grounding guidance in live GPS coordinates and nearby database reports:

```text
1. [User Voice (Tanglish)]
   "Enakku nearest bus stop ku poganum, munnadi ethavathu barrier irukka?"

2. [VOX AI — Language & Intent Detection]
   -> Detected Language: tanglish | Intent: route_compare + nearby_check
   -> Queries /api/map/nearby using live browser GPS coordinates

3. [VOX AI — Spoken + Captioned Response]
   "Unga current location kitta 250m la oru blocked footpath report irukku
    (unverified community report). Safe-a poga Route B select pannalam—
    konjam extra walk aanalum reported barriers avoid pannidum.
    Start navigation sollava?"

4. [User Voice — Hazard Reporting in Tanglish]
   "Inga bus stop pakkathula footpath la construction rubble irukku, report pannu."

5. [VOX AI — /api/ai/structure-report -> Confirmation]
   -> Drafts structured report:
      Category: construction_materials | Severity: high | Source: voice_ai
   -> Confirms coordinates via live GPS, asks before saving, and announces:
      "Report draft ready: Construction materials blocking footpath.
       Submit pannalama?"
```

---

## Future Roadmap & License

### Planned Enhancements

- **Municipal Open-Data Sync:** Two-way integration with city civic grievance portals (e.g., Greater Chennai Corporation feeds) so verified accessibility tickets flow directly to public-works crews.
- **Custom Fine-Tuned Edge Vision:** Dedicated lightweight YOLOv8/ONNX models trained on Indian urban sidewalks (potholes, open stormwater drains, broken tactile paving, encroached bollards) with optional WebGPU/ONNX browser-side inference for low-connectivity zones.
- **Wearable Haptic Integration:** Bluetooth Low Energy (BLE) directional wrist/belt vibration cues for silent obstacle and turn alerts without holding a phone in hand.
- **Pan-India Multilingual Expansion:** Extend code-switched voice understanding and regional TTS pronunciation to Hindi, Telugu, Kannada, and Malayalam.

### License

Released under the **MIT License**. Built with inclusive mobility, open standards, and WCAG accessibility principles at its core.
