from datetime import datetime, timezone
from pathlib import Path
import numpy as np
from PIL import Image

from app.core.logging import logger
from app.services.vision.base import BaseVisionDetector, DetectionItem, VisionStatus
from app.services.vision.class_mapping import map_class_to_obstacle

COCO_80_CLASSES = [
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat",
    "traffic light", "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog",
    "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella",
    "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard", "sports ball", "kite",
    "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket", "bottle",
    "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple", "sandwich",
    "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
    "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse", "remote",
    "keyboard", "cell phone", "microwave", "oven", "toaster", "sink", "refrigerator", "book",
    "clock", "vase", "scissors", "teddy bear", "hair drier", "toothbrush",
]


def _nms_numpy(boxes: np.ndarray, scores: np.ndarray, iou_threshold: float) -> list[int]:
    if len(boxes) == 0:
        return []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = (x2 - x1) * (y2 - y1)
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0.0, xx2 - xx1)
        h = np.maximum(0.0, yy2 - yy1)
        inter = w * h
        union = areas[i] + areas[order[1:]] - inter
        iou = np.where(union > 0, inter / union, 0.0)
        inds = np.where(iou <= iou_threshold)[0]
        order = order[inds + 1]
    return keep


class OnnxYoloDetector(BaseVisionDetector):
    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self._session = None
        self._load_error: str | None = None
        self._try_load()

    def _try_load(self) -> None:
        try:
            import onnxruntime as ort  # type: ignore

            if not self.model_path.exists():
                self._load_error = f"ONNX model not found at {self.model_path}."
                return
            self._session = ort.InferenceSession(
                str(self.model_path), providers=["CPUExecutionProvider"]
            )
            self._load_error = None
        except Exception as exc:
            self._load_error = f"ONNX Runtime load error: {exc}"
            logger.info("ONNX YOLO load skipped: %s", exc)

    def status(self) -> VisionStatus:
        if self._session is not None:
            return VisionStatus(
                available=True,
                backend="onnxruntime_yolo",
                model_path=str(self.model_path),
                message=f"ONNX YOLO model loaded ({self.model_path.name}).",
                supported_classes=COCO_80_CLASSES,
            )
        return VisionStatus(
            available=False,
            backend="onnxruntime_yolo",
            model_path=str(self.model_path),
            message=self._load_error or "ONNX model not loaded.",
            supported_classes=[],
        )

    def detect(
        self,
        image: Image.Image,
        conf_threshold: float,
        iou_threshold: float,
    ) -> list[DetectionItem]:
        if self._session is None:
            return []

        orig_w, orig_h = image.size
        input_size = 640
        scale = min(input_size / orig_w, input_size / orig_h)
        new_w, new_h = int(orig_w * scale), int(orig_h * scale)
        resized = image.resize((new_w, new_h), Image.Resampling.BILINEAR)
        canvas = Image.new("RGB", (input_size, input_size), (114, 114, 114))
        pad_x = (input_size - new_w) // 2
        pad_y = (input_size - new_h) // 2
        canvas.paste(resized, (pad_x, pad_y))

        arr = np.asarray(canvas, dtype=np.float32) / 255.0
        arr = np.transpose(arr, (2, 0, 1))[None, ...]

        input_name = self._session.get_inputs()[0].name
        outputs = self._session.run(None, {input_name: arr})
        preds = np.squeeze(outputs[0])
        if preds.ndim == 2 and preds.shape[0] < preds.shape[1]:
            preds = preds.T

        if preds.shape[1] < 5:
            return []

        boxes_xywh = preds[:, :4]
        class_scores = preds[:, 4:]
        cls_ids = np.argmax(class_scores, axis=1)
        confs = class_scores[np.arange(len(preds)), cls_ids]

        mask = confs >= conf_threshold
        boxes_xywh = boxes_xywh[mask]
        confs = confs[mask]
        cls_ids = cls_ids[mask]

        if len(boxes_xywh) == 0:
            return []

        cx, cy, bw, bh = boxes_xywh[:, 0], boxes_xywh[:, 1], boxes_xywh[:, 2], boxes_xywh[:, 3]
        x1 = np.clip((cx - bw / 2 - pad_x) / scale, 0, orig_w)
        y1 = np.clip((cy - bh / 2 - pad_y) / scale, 0, orig_h)
        x2 = np.clip((cx + bw / 2 - pad_x) / scale, 0, orig_w)
        y2 = np.clip((cy + bh / 2 - pad_y) / scale, 0, orig_h)
        boxes_xyxy = np.stack([x1, y1, x2, y2], axis=1)

        keep = _nms_numpy(boxes_xyxy, confs, iou_threshold)
        now = datetime.now(timezone.utc)
        items: list[DetectionItem] = []

        for idx in keep:
            cid = int(cls_ids[idx])
            class_name = COCO_80_CLASSES[cid] if cid < len(COCO_80_CLASSES) else f"class_{cid}"
            mapping = map_class_to_obstacle(class_name)
            bx = boxes_xyxy[idx]
            items.append(
                DetectionItem(
                    class_name=class_name,
                    obstacle_category=mapping["category"],
                    confidence=round(float(confs[idx]), 4),
                    bbox_xyxy=[round(float(v), 2) for v in bx],
                    bbox_normalized=[
                        round(float(bx[0]) / max(orig_w, 1), 4),
                        round(float(bx[1]) / max(orig_h, 1), 4),
                        round(float(bx[2]) / max(orig_w, 1), 4),
                        round(float(bx[3]) / max(orig_h, 1), 4),
                    ],
                    severity=mapping["severity"],
                    warning_title=mapping["warning_title"],
                    warning_message=mapping["warning_message"],
                    timestamp=now,
                )
            )
        items.sort(key=lambda d: d.confidence, reverse=True)
        return items
