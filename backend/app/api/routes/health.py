from datetime import datetime, timezone
import time
from fastapi import APIRouter, Depends
import httpx
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import check_postgis_available, get_db
from app.models.report import AccessibilityReport
from app.services.groq.client import GroqClient
from app.services.vision.service import get_vision_status


router = APIRouter(tags=["System Health"])
START_TIME = time.monotonic()

_routing_probe_cache: dict = {"ts": 0.0, "reachable": None}


async def _probe_routing_reachable(api_url: str) -> bool:
    now = time.monotonic()
    if _routing_probe_cache["reachable"] is not None and (now - _routing_probe_cache["ts"]) < 60.0:
        return bool(_routing_probe_cache["reachable"])

    reachable = False
    try:
        async with httpx.AsyncClient(timeout=3.5) as client:
            resp = await client.get(api_url.rstrip("/"))
            reachable = resp.status_code < 500
    except Exception:
        reachable = False

    _routing_probe_cache["ts"] = now
    _routing_probe_cache["reachable"] = reachable
    return reachable


@router.get("/health")
async def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = True
    live_reports_count = 0
    sample_reports_count = 0
    try:
        db.execute(text("SELECT 1"))
        live_reports_count = (
            db.query(AccessibilityReport)
            .filter(AccessibilityReport.is_sample.is_(False))
            .count()
        )
        sample_reports_count = (
            db.query(AccessibilityReport)
            .filter(AccessibilityReport.is_sample.is_(True))
            .count()
        )
    except Exception:
        db_ok = False

    groq_client = GroqClient()
    vision = get_vision_status()
    routing_reachable = await _probe_routing_reachable(settings.ROUTING_API_URL)

    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "uptime_seconds": round(time.monotonic() - START_TIME, 1),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": {
            "connected": db_ok,
            "dialect": db.bind.dialect.name if db.bind else "unknown",
            "postgis_available": check_postgis_available(),
            "live_reports_count": live_reports_count,
            "sample_reports_count": sample_reports_count,
        },
        "ai": {
            "groq_configured": groq_client.is_configured,
            "model": settings.GROQ_MODEL,
        },
        "vision": {
            "available": vision.available,
            "backend": vision.backend,
            "supported_class_count": len(vision.supported_classes),
            "message": vision.message,
        },
        "routing": {
            "provider": settings.ROUTING_PROVIDER,
            "api_url": settings.ROUTING_API_URL,
            "reachable": routing_reachable,
        },
    }
