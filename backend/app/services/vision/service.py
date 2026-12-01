import io
from pathlib import Path
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.report import ObstacleDetection
from app.services.vision.base import BaseVisionDetector, VisionStatus
from app.services.vision.onnx_detector import OnnxYoloDetector
from app.services.vision.yolo_detector import UltralyticsYoloDetector


_cached_detector: BaseVisionDetector | None = None


def get_vision_detector(force_reload: bool = False) -> BaseVisionDetector:
    global _cached_detector
    if _cached_detector is not None and not force_reload:
        return _cached_detector

    settings = get_settings()
    model_path = settings.resolved_vision_model_path
    onnx_candidate = model_path.with_suffix(".onnx")

    if model_path.suffix.lower() == ".onnx":
        _cached_detector = OnnxYoloDetector(model_path)
        return _cached_detector

    yolo = UltralyticsYoloDetector(model_path)
    if yolo.status().available:
        _cached_detector = yolo
        return _cached_detector

    if onnx_candidate.exists():
        onnx_det = OnnxYoloDetector(onnx_candidate)
        if onnx_det.status().available:
            _cached_detector = onnx_det
            return _cached_detector

    _cached_detector = yolo
    return _cached_detector


def get_vision_status() -> VisionStatus:
    return get_vision_detector().status()


def run_obstacle_detection(
    db: Session,
    image_bytes: bytes,
    user_id: str | None = None,
    latitude: float | None = None,
    longitude: float | None = None,
    conf_threshold: float | None = None,
    iou_threshold: float | None = None,
    log_detection: bool = True,
) -> dict:
    settings = get_settings()
    if len(image_bytes) > settings.max_upload_bytes:
        raise ValueError(f"Image exceeds maximum allowed size of {settings.MAX_UPLOAD_MB} MB.")

    try:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, Exception) as exc:
        raise ValueError("Invalid or unsupported image file. Please supply JPEG, PNG, or WebP.") from exc

    detector = get_vision_detector()
    status = detector.status()
    if not status.available:
        return {
            "available": False,
            "model_name": None,
            "image_width": image.width,
            "image_height": image.height,
            "detections": [],
            "primary_alert": None,
            "message": (
                f"Object detection model is not currently loaded ({status.message}). "
                "VOXPATH does not generate simulated detections. Check docs/VISION_SETUP.md to install weights."
            ),
        }

    raw_conf = conf_threshold if conf_threshold is not None else settings.VISION_CONFIDENCE_THRESHOLD
    conf = max(0.15, min(0.95, float(raw_conf)))
    iou = iou_threshold if iou_threshold is not None else settings.VISION_IOU_THRESHOLD
    detections = detector.detect(image, conf_threshold=conf, iou_threshold=iou)

    serialized = []
    for det in detections:
        record_id: str | None = None
        if log_detection:
            record = ObstacleDetection(
                user_id=user_id,
                class_name=det.class_name,
                obstacle_category=det.obstacle_category,
                confidence=det.confidence,
                bbox_json={"xyxy": det.bbox_xyxy, "normalized": det.bbox_normalized},
                model_name=Path(status.model_path).name,
                status="detected",
                latitude=latitude,
                longitude=longitude,
            )
            db.add(record)
            db.flush()
            record_id = record.id

        serialized.append(
            {
                "detection_id": record_id,
                "class_name": det.class_name,
                "obstacle_category": det.obstacle_category,
                "confidence": det.confidence,
                "bbox_xyxy": det.bbox_xyxy,
                "bbox_normalized": det.bbox_normalized,
                "severity": det.severity,
                "warning_title": det.warning_title,
                "warning_message": det.warning_message,
                "status": "detected",
                "timestamp": det.timestamp,
            }
        )

    if log_detection and serialized:
        db.commit()

    priority = {"high": 3, "medium": 2, "low": 1}
    primary_alert = None
    if serialized:
        primary_alert = max(
            serialized,
            key=lambda d: (priority.get(d["severity"], 0), d["confidence"]),
        )

    msg = (
        f"Detected {len(serialized)} object(s) using {Path(status.model_path).name}."
        if serialized
        else "No objects exceeded the confidence threshold. Obstacles may still exist outside camera range."
    )
    return {
        "available": True,
        "model_name": Path(status.model_path).name,
        "image_width": image.width,
        "image_height": image.height,
        "detections": serialized,
        "primary_alert": primary_alert,
        "message": msg,
    }
