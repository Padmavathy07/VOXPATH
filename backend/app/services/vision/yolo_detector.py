from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

from app.core.logging import logger
from app.services.vision.base import BaseVisionDetector, DetectionItem, VisionStatus
from app.services.vision.class_mapping import map_class_to_obstacle


class UltralyticsYoloDetector(BaseVisionDetector):
    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self._model = None
        self._load_error: str | None = None
        self._try_load()

    def _try_load(self) -> None:
        try:
            from ultralytics import YOLO  # type: ignore

            if not self.model_path.exists():
                self._load_error = (
                    f"Model weights not found at {self.model_path}. "
                    "Download yolov8n.pt or run `yolo predict` / setup script."
                )
                return
            self._model = YOLO(str(self.model_path))
            self._load_error = None
        except Exception as exc:
            self._load_error = f"Ultralytics YOLO unavailable: {exc}"
            logger.info("Ultralytics YOLO load skipped: %s", exc)

    def status(self) -> VisionStatus:
        if self._model is not None:
            names = list(self._model.names.values()) if hasattr(self._model, "names") else []
            return VisionStatus(
                available=True,
                backend="ultralytics_yolo",
                model_path=str(self.model_path),
                message=(
                    f"YOLOv8 COCO model loaded ({self.model_path.name}, {len(names)} classes). "
                    "Detects people, vehicles, bicycles, traffic signals, benches, etc. "
                    "Does not detect potholes, cracks, stairs, or tactile paving."
                ),
                supported_classes=[str(n) for n in names],
            )
        return VisionStatus(
            available=False,
            backend="ultralytics_yolo",
            model_path=str(self.model_path),
            message=self._load_error or "YOLO model not loaded.",
            supported_classes=[],
        )

    def detect(
        self,
        image: Image.Image,
        conf_threshold: float,
        iou_threshold: float,
    ) -> list[DetectionItem]:
        if self._model is None:
            return []

        width, height = image.size
        results = self._model.predict(
            source=image,
            conf=conf_threshold,
            iou=iou_threshold,
            verbose=False,
        )
        now = datetime.now(timezone.utc)
        items: list[DetectionItem] = []

        for result in results:
            if result.boxes is None:
                continue
            names = result.names or {}
            for box in result.boxes:
                cls_idx = int(box.cls[0].item())
                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                class_name = str(names.get(cls_idx, f"class_{cls_idx}"))
                mapping = map_class_to_obstacle(class_name)
                items.append(
                    DetectionItem(
                        class_name=class_name,
                        obstacle_category=mapping["category"],
                        confidence=round(conf, 4),
                        bbox_xyxy=[round(x1, 2), round(y1, 2), round(x2, 2), round(y2, 2)],
                        bbox_normalized=[
                            round(x1 / max(width, 1), 4),
                            round(y1 / max(height, 1), 4),
                            round(x2 / max(width, 1), 4),
                            round(y2 / max(height, 1), 4),
                        ],
                        severity=mapping["severity"],
                        warning_title=mapping["warning_title"],
                        warning_message=mapping["warning_message"],
                        timestamp=now,
                    )
                )
        items.sort(key=lambda d: d.confidence, reverse=True)
        return items
