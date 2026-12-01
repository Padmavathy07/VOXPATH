from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


REPORT_CATEGORIES = {
    "pothole",
    "construction_materials",
    "road_barrier",
    "blocked_footpath",
    "footpath_obstruction",
    "pedestrian",
    "vehicle",
    "bicycle",
    "stairs",
    "ramp",
    "other",
}

REPORT_STATUSES = {
    "submitted",
    "pending_verification",
    "verified",
    "resolved",
    "rejected",
    "expired",
}


class ReportCreate(BaseModel):
    category: str = Field(min_length=2, max_length=64)
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(min_length=5, max_length=2000)
    severity: Literal["low", "medium", "high"] = "medium"
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    address_hint: Optional[str] = Field(default=None, max_length=255)
    source: Literal["manual", "voice_ai", "camera_ai"] = "manual"
    ai_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    detection_id: Optional[str] = None
    allow_duplicate: bool = False


class ReportUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=180)
    description: Optional[str] = Field(default=None, min_length=5, max_length=2000)
    severity: Optional[Literal["low", "medium", "high"]] = None
    category: Optional[str] = Field(default=None, min_length=2, max_length=64)
    address_hint: Optional[str] = Field(default=None, max_length=255)


class ReportActionRequest(BaseModel):
    notes: Optional[str] = Field(default=None, max_length=1000)


class AdminStatusPatchRequest(BaseModel):
    status: Literal[
        "submitted",
        "pending_verification",
        "verified",
        "resolved",
        "rejected",
        "expired",
    ]
    notes: Optional[str] = Field(default=None, max_length=1000)
    duplicate_of_id: Optional[str] = None


class EvidenceOut(BaseModel):
    id: str
    file_path: str
    mime_type: str
    file_size_bytes: int
    user_consented: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class VerificationOut(BaseModel):
    id: str
    action: str
    previous_status: Optional[str]
    new_status: str
    notes: Optional[str]
    verifier_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ReportOut(BaseModel):
    id: str
    category: str
    title: str
    description: str
    severity: str
    latitude: float
    longitude: float
    address_hint: Optional[str]
    status: str
    source: str
    is_sample: bool
    reporter_id: Optional[str]
    ai_confidence: Optional[float]
    flag_count: int
    duplicate_of_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    distance_m: Optional[float] = None
    evidence_items: list[EvidenceOut] = Field(default_factory=list)
    verifications: list[VerificationOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class ReportListResponse(BaseModel):
    items: list[ReportOut]
    total: int
    page: int
    page_size: int
    duplicate_warning: Optional[dict] = None
