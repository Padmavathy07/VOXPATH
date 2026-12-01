from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.report import ObstacleDetection
from app.models.user import User
from app.schemas.vision_route import VisionDetectResponse, VisionStatusResponse
from app.services.vision.service import get_vision_status, run_obstacle_detection


router = APIRouter(prefix="/vision", tags=["VOX Vision Obstacle Detection"])


@router.get("/status", response_model=VisionStatusResponse)
def vision_status():
    settings = get_settings()
    st = get_vision_status()
    return VisionStatusResponse(
        available=st.available,
        backend=st.backend,
        model_path=st.model_path,
        confidence_threshold=settings.VISION_CONFIDENCE_THRESHOLD,
        iou_threshold=settings.VISION_IOU_THRESHOLD,
        supported_classes=st.supported_classes,
        message=st.message,
    )


@router.post("/detect", response_model=VisionDetectResponse)
async def detect_obstacles(
    file: UploadFile = File(...),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    confidence_threshold: Optional[float] = Form(default=None),
    log_detection: bool = Form(default=True),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    allowed_mime = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
    if file.content_type and file.content_type.lower() not in allowed_mime:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload JPEG, PNG, or WebP.",
        )

    image_bytes = await file.read()
    try:
        result = run_obstacle_detection(
            db=db,
            image_bytes=image_bytes,
            user_id=current_user.id if current_user else None,
            latitude=latitude,
            longitude=longitude,
            conf_threshold=confidence_threshold,
            log_detection=log_detection,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return VisionDetectResponse(**result)


@router.post("/detections/{detection_id}/dismiss")
def dismiss_detection(
    detection_id: str,
    false_positive: bool = False,
    db: Session = Depends(get_db),
):
    det = db.query(ObstacleDetection).filter(ObstacleDetection.id == detection_id).first()
    if not det:
        raise HTTPException(status_code=404, detail="Detection record not found.")
    det.status = "false_positive" if false_positive else "dismissed"
    db.commit()
    return {"id": det.id, "status": det.status}
