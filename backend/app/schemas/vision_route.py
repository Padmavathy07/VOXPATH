from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class DetectionItemOut(BaseModel):
    detection_id: Optional[str] = None
    class_name: str
    obstacle_category: str
    confidence: float
    bbox_xyxy: list[float]
    bbox_normalized: list[float]
    severity: str
    warning_title: str
    warning_message: str
    status: str = "detected"
    timestamp: datetime


class VisionDetectResponse(BaseModel):
    available: bool
    model_name: Optional[str] = None
    image_width: Optional[int] = None
    image_height: Optional[int] = None
    detections: list[DetectionItemOut] = Field(default_factory=list)
    primary_alert: Optional[DetectionItemOut] = None
    message: str
    safety_notice: str = (
        "Camera detections are supplementary information only. "
        "VOXPATH cannot measure exact depth or guarantee a clear or safe path."
    )


class VisionStatusResponse(BaseModel):
    available: bool
    backend: str
    model_path: str
    confidence_threshold: float
    iou_threshold: float
    supported_classes: list[str] = Field(default_factory=list)
    message: str


class RouteCompareRequest(BaseModel):
    origin_lat: float = Field(ge=-90.0, le=90.0)
    origin_lng: float = Field(ge=-180.0, le=180.0)
    dest_lat: float = Field(ge=-90.0, le=90.0)
    dest_lng: float = Field(ge=-180.0, le=180.0)
    avoid_categories: list[str] = Field(default_factory=list)
    prefer_ramps: bool = True
    include_sample: bool = True


class RouteOptionOut(BaseModel):
    route_index: int
    summary: str
    distance_m: float
    duration_s: float
    geometry_geojson: dict[str, Any]
    nearby_obstacles_count: int
    live_obstacles_count: int = 0
    sample_obstacles_count: int = 0
    verified_obstacles_count: int
    barriers: list[dict[str, Any]] = Field(default_factory=list)
    steps: list[dict[str, Any]] = Field(default_factory=list)
    data_freshness: str
    safety_disclaimer: str


class RouteCompareResponse(BaseModel):
    routing_available: bool
    provider: str
    message: str
    routes: list[RouteOptionOut] = Field(default_factory=list)
    area_reports: list[dict[str, Any]] = Field(default_factory=list)
    safety_disclaimer: str = (
        "Absence of reported obstacles does not mean a route is completely safe or barrier-free. "
        "Always stay alert to changing pedestrian conditions."
    )


class NotificationOut(BaseModel):
    id: str
    title: str
    message: str
    spoken_message: Optional[str]
    severity: str
    category: str
    is_read: bool
    report_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}
