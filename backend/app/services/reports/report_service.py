import hashlib
from typing import Optional
from sqlalchemy.orm import Session

from app.models.report import AccessibilityReport, ObstacleDetection, VerificationRecord
from app.schemas.report import REPORT_CATEGORIES, ReportCreate, ReportUpdate
from app.services.reports.duplicate_detector import check_duplicate_report


def create_report(
    db: Session,
    payload: ReportCreate,
    user_id: Optional[str],
    client_ip: str = "guest",
) -> tuple[AccessibilityReport, Optional[AccessibilityReport]]:
    category = payload.category.strip().lower()
    if category not in REPORT_CATEGORIES:
        category = "other"

    duplicate = check_duplicate_report(
        db,
        category=category,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    if duplicate and not payload.allow_duplicate:
        return duplicate, duplicate

    # AI / camera reports are never auto-verified; they enter pending_verification or submitted
    initial_status = (
        "pending_verification" if payload.source in {"camera_ai", "voice_ai"} else "submitted"
    )
    anon_hash = None
    if not user_id:
        anon_hash = hashlib.sha256(client_ip.encode("utf-8")).hexdigest()[:16]

    report = AccessibilityReport(
        category=category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        latitude=payload.latitude,
        longitude=payload.longitude,
        address_hint=payload.address_hint.strip() if payload.address_hint else None,
        status=initial_status,
        source=payload.source,
        is_sample=False,
        reporter_id=user_id,
        anonymous_reporter_hash=anon_hash,
        ai_confidence=payload.ai_confidence,
        duplicate_of_id=duplicate.id if duplicate else None,
    )
    db.add(report)
    db.flush()

    db.add(
        VerificationRecord(
            report_id=report.id,
            verifier_id=user_id,
            action="created",
            previous_status=None,
            new_status=initial_status,
            notes=f"Created via {payload.source}.",
        )
    )

    if payload.detection_id:
        det = (
            db.query(ObstacleDetection)
            .filter(ObstacleDetection.id == payload.detection_id)
            .first()
        )
        if det:
            det.report_id = report.id
            det.status = "confirmed"

    db.commit()
    db.refresh(report)
    return report, None


def update_report(
    db: Session,
    report: AccessibilityReport,
    payload: ReportUpdate,
) -> AccessibilityReport:
    if payload.title is not None:
        report.title = payload.title.strip()
    if payload.description is not None:
        report.description = payload.description.strip()
    if payload.severity is not None:
        report.severity = payload.severity
    if payload.category is not None:
        cat = payload.category.strip().lower()
        report.category = cat if cat in REPORT_CATEGORIES else "other"
    if payload.address_hint is not None:
        report.address_hint = payload.address_hint.strip()
    db.commit()
    db.refresh(report)
    return report
