from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[str] = None
    guest_session_id: Optional[str] = None
    preferred_language: Literal["en", "ta", "tanglish"] = "en"
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    visual_assist: bool = True
    hearing_assist: bool = False


class ChatResponse(BaseModel):
    conversation_id: str
    spoken_text: str
    display_text: str
    detected_language: str
    intent: str
    suggested_next_action: Optional[str] = None
    follow_up_question: Optional[str] = None
    structured_data: dict[str, Any] = Field(default_factory=dict)
    service_status: Literal["ok", "unconfigured", "unavailable"] = "ok"
    model_used: Optional[str] = None
    error_detail: Optional[str] = None


class IntentRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    preferred_language: Literal["en", "ta", "tanglish"] = "en"


class IntentResponse(BaseModel):
    intent: str
    detected_language: str
    confidence_note: str
    suggested_next_action: Optional[str] = None
    service_status: str = "ok"


class StructureReportRequest(BaseModel):
    description: str = Field(min_length=3, max_length=2000)
    preferred_language: Literal["en", "ta", "tanglish"] = "en"
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)


class StructuredReportDraft(BaseModel):
    category: str
    title: str
    description: str
    severity: Literal["low", "medium", "high"]
    address_hint: Optional[str] = None
    missing_fields: list[str] = Field(default_factory=list)
    follow_up_questions: list[str] = Field(default_factory=list)
    service_status: str = "ok"
    note: Optional[str] = None


class ConversationMessageOut(BaseModel):
    id: str
    role: str
    content: str
    spoken_text: Optional[str]
    detected_language: Optional[str]
    intent: Optional[str]
    suggested_action: Optional[str]
    structured_data: Optional[dict[str, Any]]
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationOut(BaseModel):
    id: str
    language: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: list[ConversationMessageOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}
