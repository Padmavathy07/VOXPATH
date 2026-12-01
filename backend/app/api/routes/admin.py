from collections import Counter
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.database.session import get_db
from app.models.report import AccessibilityReport
from app.models.system import AdminActivityLog
from app.models.user import User
from app.schemas.report import AdminStatusPatchRequest, ReportListResponse, ReportOut
from app.services.maps.clustering import build_report_clusters
from app.services.reports.verification_service import transition_report_status


router = APIRouter(prefix="/admin", tags=["Administrator Dashboard"])


@router.get("/dashboard")
def admin_dashboard(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reports = db.query(AccessibilityReport).all()
    status_counts = dict(Counter(r.status for r in reports))
    category_counts = dict(Counter(r.category for r in reports))
    location_counts = dict(
        Counter((r.address_hint or "Unspecified area") for r in reports).most_common(8)
    )
    active_users = db.query(User).filter(User.is_active.is_(True)).count()

    daily_trends: dict[str, int] = {}
    for r in reports:
        day_key = r.created_at.strftime("%Y-%m-%d")
        daily_trends[day_key] = daily_trends.get(day_key, 0) + 1
    trends = [{"date": k, "count": v} for k, v in sorted(daily_trends.items())[-14:]]

    recent_logs = (
        db.query(AdminActivityLog)
        .order_by(AdminActivityLog.created_at.desc())
        .limit(15)
        .all()
    )

    return {
        "totals": {
            "total_reports": len(reports),
            "pending_verification": status_counts.get("pending_verification", 0)
            + status_counts.get("submitted", 0),
            "verified": status_counts.get("verified", 0),
            "resolved": status_counts.get("resolved", 0),
            "rejected": status_counts.get("rejected", 0),
            "active_users": active_users,
            "live_reports": sum(1 for r in reports if not r.is_sample),
            "sample_reports": sum(1 for r in reports if r.is_sample),
        },
        "by_category": category_counts,
        "by_location": location_counts,
        "clusters": build_report_clusters(db=db, precision=2, include_sample=True),
        "trends": trends,
        "recent_activity": [
            {
                "id": log.id,
                "action": log.action,
                "target_type": log.target_type,
                "target_id": log.target_id,
                "details": log.details_json,
                "created_at": log.created_at,
            }
            for log in recent_logs
        ],
    }


@router.get("/reports", response_model=ReportListResponse)
def admin_list_reports(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = None,
    include_sample: bool = True,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(AccessibilityReport)
    if status_filter:
        query = query.filter(AccessibilityReport.status == status_filter)
    if category:
        query = query.filter(AccessibilityReport.category == category)
    if not include_sample:
        query = query.filter(AccessibilityReport.is_sample.is_(False))

    total = query.count()
    items = (
        query.order_by(
            AccessibilityReport.flag_count.desc(),
            AccessibilityReport.created_at.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return ReportListResponse(
        items=[ReportOut.model_validate(r) for r in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.patch("/reports/{report_id}/status", response_model=ReportOut)
def admin_update_report_status(
    report_id: str,
    payload: AdminStatusPatchRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    updated = transition_report_status(
        db=db,
        report=report,
        new_status=payload.status,
        actor_id=admin_user.id,
        action_name=payload.status,
        notes=payload.notes,
        duplicate_of_id=payload.duplicate_of_id,
        is_admin_action=True,
    )
    return ReportOut.model_validate(updated)


@router.get("/logs")
def admin_activity_logs(
    limit: int = Query(default=50, ge=1, le=200),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(AdminActivityLog)
        .order_by(AdminActivityLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": log.id,
            "admin_id": log.admin_id,
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "details": log.details_json,
            "created_at": log.created_at,
        }
        for log in logs
    ]
