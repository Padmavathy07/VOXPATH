import math
from typing import Optional
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.session import check_postgis_available
from app.models.report import AccessibilityReport


EARTH_RADIUS_M = 6371000.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return EARTH_RADIUS_M * c


def find_nearby_reports(
    db: Session,
    latitude: float,
    longitude: float,
    radius_meters: float = 1500.0,
    status_filter: Optional[str] = None,
    category_filter: Optional[str] = None,
    include_sample: bool = True,
    limit: int = 100,
) -> list[tuple[AccessibilityReport, float]]:
    if check_postgis_available():
        sql = text(
            """
            SELECT id, ST_Distance(
                ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
            ) AS dist_m
            FROM accessibility_reports
            WHERE ST_DWithin(
                ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                :radius
            )
            ORDER BY dist_m ASC
            LIMIT :limit
            """
        )
        rows = db.execute(
            sql, {"lat": latitude, "lng": longitude, "radius": radius_meters, "limit": limit}
        ).fetchall()
        id_to_dist = {r[0]: float(r[1]) for r in rows}
        if not id_to_dist:
            return []
        query = db.query(AccessibilityReport).filter(AccessibilityReport.id.in_(id_to_dist.keys()))
        if status_filter:
            query = query.filter(AccessibilityReport.status == status_filter)
        if category_filter:
            query = query.filter(AccessibilityReport.category == category_filter)
        if not include_sample:
            query = query.filter(AccessibilityReport.is_sample.is_(False))
        reports = query.all()
        paired = [(r, id_to_dist[r.id]) for r in reports]
        paired.sort(key=lambda item: item[1])
        return paired[:limit]

    # Bounding-box prefilter + exact Haversine distance fallback (SQLite / standard SQL)
    lat_delta = radius_meters / 111320.0
    cos_lat = max(math.cos(math.radians(latitude)), 0.1)
    lng_delta = radius_meters / (111320.0 * cos_lat)

    query = db.query(AccessibilityReport).filter(
        AccessibilityReport.latitude.between(latitude - lat_delta, latitude + lat_delta),
        AccessibilityReport.longitude.between(longitude - lng_delta, longitude + lng_delta),
    )
    if status_filter:
        query = query.filter(AccessibilityReport.status == status_filter)
    if category_filter:
        query = query.filter(AccessibilityReport.category == category_filter)
    if not include_sample:
        query = query.filter(AccessibilityReport.is_sample.is_(False))

    candidates = query.all()
    results: list[tuple[AccessibilityReport, float]] = []
    for report in candidates:
        dist = haversine_meters(latitude, longitude, report.latitude, report.longitude)
        if dist <= radius_meters:
            results.append((report, dist))

    results.sort(key=lambda item: item[1])
    return results[:limit]
