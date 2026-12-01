from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserPreferenceSchema(BaseModel):
    visual_assist: bool = True
    hearing_assist: bool = False
    language: Literal["en", "ta", "tanglish"] = "en"
    haptic_enabled: bool = True
    voice_alerts_enabled: bool = True
    visual_alerts_enabled: bool = True
    speech_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    preferred_voice: Optional[str] = None
    text_size: Literal["normal", "large", "xlarge"] = "normal"
    high_contrast: bool = False
    alert_intensity: Literal["low", "medium", "high"] = "medium"
    notification_categories: list[str] = Field(
        default_factory=lambda: [
            "pothole",
            "construction_materials",
            "road_barrier",
            "blocked_footpath",
            "footpath_obstruction",
        ]
    )

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    preferences: Optional[UserPreferenceSchema] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class SavedLocationCreate(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    address: Optional[str] = Field(default=None, max_length=255)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)


class SavedLocationOut(BaseModel):
    id: str
    label: str
    address: Optional[str]
    latitude: float
    longitude: float
    created_at: datetime

    model_config = {"from_attributes": True}
