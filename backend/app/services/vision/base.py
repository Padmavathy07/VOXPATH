from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from PIL import Image


@dataclass
class DetectionItem:
    class_name: str
    obstacle_category: str
    confidence: float
    bbox_xyxy: list[float]
    bbox_normalized: list[float]
    severity: str
    warning_title: str
    warning_message: str
    timestamp: datetime


@dataclass
class VisionStatus:
    available: bool
    backend: str
    model_path: str
    message: str
    supported_classes: list[str]


class BaseVisionDetector(ABC):
    @abstractmethod
    def status(self) -> VisionStatus:
        raise NotImplementedError

    @abstractmethod
    def detect(
        self,
        image: Image.Image,
        conf_threshold: float,
        iou_threshold: float,
    ) -> list[DetectionItem]:
        raise NotImplementedError
