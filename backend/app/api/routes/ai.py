from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.rate_limit import rate_limit_ai
from app.database.session import get_db
from app.models.conversation import Conversation
from app.models.user import User
from app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ConversationOut,
    IntentRequest,
    IntentResponse,
    StructuredReportDraft,
    StructureReportRequest,
)
from app.services.groq.conversation_service import (
    process_chat_turn,
    structure_report_with_ai,
)
from app.services.groq.safety_rules import classify_intent_rule, detect_language_rule


router = APIRouter(prefix="/ai", tags=["VOX AI Conversational Assistant"])


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(rate_limit_ai)])
async def ai_chat(
    payload: ChatRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    result = await process_chat_turn(
        db=db,
        message=payload.message,
        user_id=current_user.id if current_user else None,
        guest_session_id=payload.guest_session_id,
        conversation_id=payload.conversation_id,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude,
        longitude=payload.longitude,
        visual_assist=payload.visual_assist,
        hearing_assist=payload.hearing_assist,
    )
    return ChatResponse(**result)


@router.post("/intent", response_model=IntentResponse)
def classify_intent(payload: IntentRequest):
    lang = detect_language_rule(payload.text, payload.preferred_language)
    intent, action = classify_intent_rule(payload.text)
    return IntentResponse(
        intent=intent,
        detected_language=lang,
        confidence_note="Rule-based intent pre-classification",
        suggested_next_action=action,
        service_status="ok",
    )


@router.post(
    "/structure-report",
    response_model=StructuredReportDraft,
    dependencies=[Depends(rate_limit_ai)],
)
async def structure_report(payload: StructureReportRequest):
    result = await structure_report_with_ai(
        description=payload.description,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    return StructuredReportDraft(**result)


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(
    guest_session_id: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if current_user:
        rows = (
            db.query(Conversation)
            .filter(Conversation.user_id == current_user.id)
            .order_by(Conversation.updated_at.desc())
            .limit(20)
            .all()
        )
    elif guest_session_id:
        rows = (
            db.query(Conversation)
            .filter(Conversation.guest_session_id == guest_session_id)
            .order_by(Conversation.updated_at.desc())
            .limit(20)
            .all()
        )
    else:
        return []
    return [ConversationOut.model_validate(c) for c in rows]


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
def get_conversation(
    conversation_id: str,
    guest_session_id: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    if current_user and conv.user_id == current_user.id:
        return ConversationOut.model_validate(conv)
    if guest_session_id and conv.guest_session_id == guest_session_id:
        return ConversationOut.model_validate(conv)
    if current_user and current_user.role == "admin":
        return ConversationOut.model_validate(conv)
    raise HTTPException(status_code=403, detail="Not authorized to access this conversation.")
