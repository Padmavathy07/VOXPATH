from datetime import datetime, timezone
import math
from typing import Any
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.report import AccessibilityReport
from app.models.system import RouteQuery
from app.services.maps.geo_service import find_nearby_reports, haversine_meters
from app.services.routing.base import BaseRoutingProvider, RoutingProviderError
from app.services.routing.osrm_provider import OSRMRoutingProvider


def get_routing_provider() -> BaseRoutingProvider:
    return OSRMRoutingProvider()


def _point_to_segment_distance_m(
    p_lat: float, p_lng: float, a_lat: float, a_lng: float, b_lat: float, b_lng: float
) -> float:
    cos_lat = math.cos(math.radians(p_lat))
    m_per_deg_lat = 111320.0
    m_per_deg_lng = 111320.0 * max(cos_lat, 0.1)

    ax, ay = (a_lng - p_lng) * m_per_deg_lng, (a_lat - p_lat) * m_per_deg_lat
    bx, by = (b_lng - p_lng) * m_per_deg_lng, (b_lat - p_lat) * m_per_deg_lat
    dx, dy = bx - ax, by - ay
    seg_len_sq = dx * dx + dy * dy
    if seg_len_sq == 0:
        return math.hypot(ax, ay)
    t = max(0.0, min(1.0, -(ax * dx + ay * dy) / seg_len_sq))
    proj_x = ax + t * dx
    proj_y = ay + t * dy
    return math.hypot(proj_x, proj_y)


def _min_distance_to_polyline_m(lat: float, lng: float, coords_lng_lat: list[list[float]]) -> float:
    if not coords_lng_lat:
        return float("inf")
    if len(coords_lng_lat) == 1:
        return haversine_meters(lat, lng, coords_lng_lat[0][1], coords_lng_lat[0][0])
    min_d = float("inf")
    for i in range(len(coords_lng_lat) - 1):
        a_lng, a_lat = coords_lng_lat[i][0], coords_lng_lat[i][1]
        b_lng, b_lat = coords_lng_lat[i + 1][0], coords_lng_lat[i + 1][1]
        d = _point_to_segment_distance_m(lat, lng, a_lat, a_lng, b_lat, b_lng)
        if d < min_d:
            min_d = d
    return min_d


async def compare_accessible_routes(
    db: Session,
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    avoid_categories: list[str],
    prefer_ramps: bool,
    include_sample: bool,
    user_id: str | None = None,
) -> dict[str, Any]:
    settings = get_settings()
    provider = get_routing_provider()

    # Collect active reports around the origin-destination bounding region
    mid_lat = (origin_lat + dest_lat) / 2.0
    mid_lng = (origin_lng + dest_lng) / 2.0
    span_m = max(haversine_meters(origin_lat, origin_lng, dest_lat, dest_lng) + 1500.0, 2000.0)
    nearby_pairs = find_nearby_reports(
        db,
        latitude=mid_lat,
        longitude=mid_lng,
        radius_meters=min(span_m, 25000.0),
        include_sample=include_sample,
        limit=300,
    )
    active_reports = [
        (r, d)
        for (r, d) in nearby_pairs
        if r.status not in {"resolved", "rejected", "expired"}
    ]

    area_reports_summary = [
        {
            "id": r.id,
            "title": r.title,
            "category": r.category,
            "severity": r.severity,
            "status": r.status,
            "source": r.source,
            "is_sample": r.is_sample,
            "latitude": r.latitude,
            "longitude": r.longitude,
            "created_at": r.created_at.isoformat(),
            "distance_from_midpoint_m": round(d, 1),
        }
        for r, d in active_reports[:20]
    ]

    try:
        raw_routes = await provider.get_pedestrian_routes(
            origin_lat, origin_lng, dest_lat, dest_lng
        )
    except RoutingProviderError as exc:
        db.add(
            RouteQuery(
                user_id=user_id,
                origin_lat=origin_lat,
                origin_lng=origin_lng,
                dest_lat=dest_lat,
                dest_lng=dest_lng,
                preferences_json={"avoid_categories": avoid_categories, "prefer_ramps": prefer_ramps},
                provider=settings.ROUTING_PROVIDER,
                routes_found=0,
                obstacles_flagged=len(active_reports),
            )
        )
        db.commit()
        return {
            "routing_available": False,
            "provider": settings.ROUTING_PROVIDER,
            "message": (
                f"Pedestrian routing is currently unavailable ({exc}). "
                "Showing known accessibility reports in the area instead of inventing a route."
            ),
            "routes": [],
            "area_reports": area_reports_summary,
        }

    compared_routes = []
    total_flagged = 0
    now_iso = datetime.now(timezone.utc).isoformat()

    for idx, raw in enumerate(raw_routes):
        coords = raw.geometry_geojson.get("coordinates") or []
        barriers = []
        verified_count = 0
        live_count = 0
        sample_count = 0
        for report, _ in active_reports:
            if report.category == "ramp":
                continue
            dist_to_route = _min_distance_to_polyline_m(report.latitude, report.longitude, coords)
            if dist_to_route <= 55.0:
                if report.is_sample:
                    sample_count += 1
                else:
                    live_count += 1
                if report.status == "verified" and not report.is_sample:
                    verified_count += 1
                barriers.append(
                    {
                        "id": report.id,
                        "title": report.title,
                        "category": report.category,
                        "severity": report.severity,
                        "status": report.status,
                        "source": report.source,
                        "is_sample": report.is_sample,
                        "distance_to_route_m": round(dist_to_route, 1),
                        "latitude": report.latitude,
                        "longitude": report.longitude,
                        "created_at": report.created_at.isoformat(),
                        "matches_avoid_preference": report.category in avoid_categories,
                    }
                )
        total_flagged += len(barriers)
        compared_routes.append(
            {
                "route_index": idx,
                "summary": raw.summary,
                "distance_m": raw.distance_m,
                "duration_s": raw.duration_s,
                "geometry_geojson": raw.geometry_geojson,
                "nearby_obstacles_count": len(barriers),
                "live_obstacles_count": live_count,
                "sample_obstacles_count": sample_count,
                "verified_obstacles_count": verified_count,
                "barriers": barriers,
                "steps": raw.steps,
                "data_freshness": now_iso,
                "safety_disclaimer": (
                    "Absence of reported obstacles does not mean this route is completely safe or accessible."
                ),
            }
        )

    compared_routes.sort(
        key=lambda r: (
            sum(1 for b in r["barriers"] if b["matches_avoid_preference"]),
            r["nearby_obstacles_count"],
            r["distance_m"],
        )
    )

    db.add(
        RouteQuery(
            user_id=user_id,
            origin_lat=origin_lat,
            origin_lng=origin_lng,
            dest_lat=dest_lat,
            dest_lng=dest_lng,
            preferences_json={"avoid_categories": avoid_categories, "prefer_ramps": prefer_ramps},
            provider=settings.ROUTING_PROVIDER,
            routes_found=len(compared_routes),
            obstacles_flagged=total_flagged,
        )
    )
    db.commit()

    return {
        "routing_available": True,
        "provider": settings.ROUTING_PROVIDER,
        "message": f"Found {len(compared_routes)} pedestrian route option(s) via {settings.ROUTING_PROVIDER.upper()}.",
        "routes": compared_routes,
        "area_reports": area_reports_summary,
    }
