from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.models.report import AccessibilityReport
from app.services.maps.geo_service import find_nearby_reports


def check_duplicate_report(
    db: Session,
    category: str,
    latitude: float,
    longitude: float,
    radius_meters: float = 50.0,
    window_hours: int = 72,
) -> AccessibilityReport | None:
    nearby = find_nearby_reports(
        db,
        latitude=latitude,
        longitude=longitude,
        radius_meters=radius_meters,
        category_filter=category,
        include_sample=True,
        limit=10,
    )
    cutoff = datetime.now(timezone.utc) - timedelta(hours=window_hours)
    for report, _dist in nearby:
        if report.status in {"rejected", "resolved", "expired"}:
            continue
        created = report.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        if created >= cutoff:
            return report
    return None
