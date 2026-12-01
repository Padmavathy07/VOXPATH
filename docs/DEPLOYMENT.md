# VOXPATH Deployment Guide (3-Day Judging & Hosted Access)

To allow judges to test VOXPATH from any phone or laptop (including live browser GPS and camera access, which require **HTTPS** outside `localhost`), deploy the backend and frontend to public HTTPS hosts rather than relying on your local laptop's `localhost` address.

---

## 1. Backend Deployment (Render / Railway / Fly.io / VPS)

### Recommended Setup
- **Runtime**: Python 3.12 (`backend/`)
- **Persistent Storage**:
  - **Option A (Recommended for 3+ days)**: Attach a **PostgreSQL** database (with PostGIS enabled if available) and set `DATABASE_URL=postgresql+psycopg2://...` (install `backend/requirements-postgres.txt`).
  - **Option B (SQLite with Persistent Disk)**: Mount a persistent volume at `/data` and set `DATABASE_URL=sqlite:////data/voxpath.db`. **Never** use an ephemeral container filesystem for SQLite, or restarts will wipe submitted reports.
- **One-Time Seeding**:
  - `AUTO_SEED_DEMO_ON_FIRST_INIT=true` seeds demo users and sample records **once** and stores `initial_seed_completed=true` in `app_metadata`, so restarts never re-seed or duplicate sample records.

### Required Environment Variables (Backend)
```env
ENVIRONMENT=production
DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/voxpath
AUTO_SEED_DEMO_ON_FIRST_INIT=true
SECRET_KEY=<generate-a-long-random-secret>
CORS_ORIGINS=https://your-frontend-domain.vercel.app
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_WHISPER_MODEL=whisper-large-v3-turbo
ROUTING_PROVIDER=osrm
ROUTING_API_URL=https://router.project-osrm.org
VISION_MODEL_PATH=../models/yolov8n.pt
VISION_CONFIDENCE_THRESHOLD=0.35
VISION_IOU_THRESHOLD=0.45
RATE_LIMIT_ENABLED=true
```

### Start Command (Production)
```bash
cd backend
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```
*(Ensure `models/yolov8n.pt` is present in the image or downloaded at build time via `python models/download_yolo.py`, and ensure at least 1–2 GB RAM on the backend host for PyTorch + YOLOv8n.)*

---

## 2. Frontend Deployment (Vercel / Netlify / Cloudflare Pages)

1. Set the build root to `frontend/`.
2. Set environment variable (public URL only — **never** put API keys in `VITE_*`):
   ```env
   VITE_API_BASE_URL=https://your-backend-domain.onrender.com
   ```
3. Build command: `npm run build`
4. Output directory: `dist`
5. Ensure SPA rewrites route all paths to `/index.html` (e.g., Vercel `vercel.json` or Netlify `_redirects`: `/* /index.html 200`).
6. Update `CORS_ORIGINS` on the backend to match the deployed HTTPS frontend URL exactly.

---

## 3. External Dependencies & Honest Limitations

Free third-party services do **not** guarantee 100% 3-day uptime or SLA:
- **Public OSRM (`router.project-osrm.org`)**: Community demo server with rate limits and occasional outages. For guaranteed judging reliability, configure `ROUTING_API_URL` to a self-hosted OSRM instance or commercial provider. If OSRM fails, VOXPATH honestly reports routing unavailability instead of fabricating routes.
- **OpenStreetMap Nominatim (`nominatim.openstreetmap.org`)**: Free geocoding subject to usage limits; map-click coordinate selection always works as a fallback.
- **Groq API (`api.groq.com`)**: Requires a valid `GROQ_API_KEY` and is subject to Groq tier rate limits; VOXPATH falls back honestly to rule-based intent detection and local DB lookups if unreachable.
- **Browser Geolocation, Camera & Web Speech APIs**: Require **HTTPS** (or `localhost`), explicit user permission, and browser support. Text input, still-image upload, and manual map pins remain available if permissions are denied.
