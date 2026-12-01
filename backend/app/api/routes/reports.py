import io
from pathlib import Path
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.config import get_settings
from app.core.rate_limit import rate_limit_reports
from app.database.session import get_db
from app.models.report import AccessibilityReport, ReportEvidence
from app.models.user import User
from app.schemas.report import (
    EvidenceOut,
    ReportActionRequest,
    ReportCreate,
    ReportListResponse,
    ReportOut,
    ReportUpdate,
)
from app.services.reports.report_service import create_report, update_report
from app.services.reports.verification_service import (
    flag_report,
    transition_report_status,
)


router = APIRouter(prefix="/reports", tags=["Accessibility Reports"])


@router.post(
    "",
    response_model=ReportOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_reports)],
)
def submit_report(
    payload: ReportCreate,
    request: Request,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "guest"
    report, duplicate = create_report(
        db=db,
        payload=payload,
        user_id=current_user.id if current_user else None,
        client_ip=client_ip,
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "A similar active report already exists within 50m.",
                "existing_report_id": duplicate.id,
                "existing_title": duplicate.title,
            },
        )
    return ReportOut.model_validate(report)


@router.get("", response_model=ReportListResponse)
def list_reports(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = None,
    include_sample: bool = True,
    mine_only: bool = False,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(AccessibilityReport)
    if status_filter:
        query = query.filter(AccessibilityReport.status == status_filter)
    if category:
        query = query.filter(AccessibilityReport.category == category)
    if not include_sample:
        query = query.filter(AccessibilityReport.is_sample.is_(False))
    if mine_only:
        if not current_user:
            raise HTTPException(status_code=401, detail="Sign in to view your reports.")
        query = query.filter(AccessibilityReport.reporter_id == current_user.id)

    total = query.count()
    items = (
        query.order_by(AccessibilityReport.created_at.desc())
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


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: str, db: Session = Depends(get_db)):
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    return ReportOut.model_validate(report)


@router.patch("/{report_id}", response_model=ReportOut)
def patch_report(
    report_id: str,
    payload: ReportUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    if current_user.role != "admin" and report.reporter_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only edit reports you submitted.",
        )
    updated = update_report(db, report, payload)
    return ReportOut.model_validate(updated)


@router.post("/{report_id}/verify", response_model=ReportOut)
def verify_report(
    report_id: str,
    payload: ReportActionRequest = ReportActionRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only authorised administrators can officially verify reports.",
        )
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
        new_status="verified",
        actor_id=current_user.id,
        action_name="verified",
        notes=payload.notes,
        is_admin_action=True,
    )
    return ReportOut.model_validate(updated)


@router.post("/{report_id}/resolve", response_model=ReportOut)
def resolve_report(
    report_id: str,
    payload: ReportActionRequest = ReportActionRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    if current_user.role != "admin" and report.reporter_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Only the report owner or an administrator can mark a report resolved.",
        )
    updated = transition_report_status(
        db=db,
        report=report,
        new_status="resolved",
        actor_id=current_user.id,
        action_name="resolved",
        notes=payload.notes,
        is_admin_action=current_user.role == "admin",
    )
    return ReportOut.model_validate(updated)


@router.post("/{report_id}/flag", response_model=ReportOut)
def flag_report_endpoint(
    report_id: str,
    payload: ReportActionRequest = ReportActionRequest(),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    updated = flag_report(
        db=db,
        report=report,
        actor_id=current_user.id if current_user else None,
        notes=payload.notes,
    )
    return ReportOut.model_validate(updated)


@router.post(
    "/{report_id}/evidence",
    response_model=EvidenceOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_report_evidence(
    report_id: str,
    file: UploadFile = File(...),
    user_consented: bool = Form(default=False),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if not user_consented:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent is required before saving evidence images.",
        )
    report = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    settings = get_settings()
    allowed = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
    if not file.content_type or file.content_type.lower() not in allowed:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WebP evidence images are allowed.")

    raw = await file.read()
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Evidence image exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )

    try:
        img = Image.open(io.BytesIO(raw))
        img.verify()
    except (UnidentifiedImageError, Exception) as exc:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.") from exc

    ext = ".jpg" if "jpeg" in file.content_type or "jpg" in file.content_type else (
        ".png" if "png" in file.content_type else ".webp"
    )
    filename = f"{report.id}_{uuid.uuid4().hex[:10]}{ext}"
    upload_dir = settings.resolved_upload_dir
    dest = Path(upload_dir) / filename
    dest.write_bytes(raw)

    ev = ReportEvidence(
        report_id=report.id,
        file_path=f"/uploads/{filename}",
        mime_type=file.content_type.lower(),
        file_size_bytes=len(raw),
        user_consented=True,
        uploaded_by=current_user.id if current_user else None,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return EvidenceOut.model_validate(ev)
