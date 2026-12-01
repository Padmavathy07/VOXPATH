from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.report import AccessibilityReport
from app.schemas.report import ReportOut
from app.services.maps.clustering import build_report_clusters
from app.services.maps.geo_service import find_nearby_reports


router = APIRouter(prefix="/map", tags=["GIS Accessibility Maps"])


@router.get("/reports", response_model=list[ReportOut])
def get_map_reports(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = None,
    include_sample: bool = True,
    limit: int = Query(default=250, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(AccessibilityReport)
    if status_filter:
        query = query.filter(AccessibilityReport.status == status_filter)
    if category:
        query = query.filter(AccessibilityReport.category == category)
    if not include_sample:
        query = query.filter(AccessibilityReport.is_sample.is_(False))
    rows = query.order_by(AccessibilityReport.created_at.desc()).limit(limit).all()
    return [ReportOut.model_validate(r) for r in rows]


@router.get("/nearby", response_model=list[ReportOut])
def get_nearby_reports(
    lat: float = Query(ge=-90.0, le=90.0),
    lng: float = Query(ge=-180.0, le=180.0),
    radius_m: float = Query(default=1500.0, ge=50.0, le=50000.0),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = None,
    include_sample: bool = True,
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    pairs = find_nearby_reports(
        db=db,
        latitude=lat,
        longitude=lng,
        radius_meters=radius_m,
        status_filter=status_filter,
        category_filter=category,
        include_sample=include_sample,
        limit=limit,
    )
    out = []
    for report, dist in pairs:
        item = ReportOut.model_validate(report)
        item.distance_m = round(dist, 1)
        out.append(item)
    return out


@router.get("/clusters")
def get_map_clusters(
    precision: int = Query(default=2, ge=1, le=4),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    include_sample: bool = True,
    db: Session = Depends(get_db),
):
    return {
        "clusters": build_report_clusters(
            db=db,
            precision=precision,
            include_sample=include_sample,
            status_filter=status_filter,
        )
    }
