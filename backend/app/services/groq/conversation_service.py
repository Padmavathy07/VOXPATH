import json
from typing import Any
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import logger
from app.models.conversation import Conversation, ConversationMessage
from app.services.groq.client import (
    GroqAPIError,
    GroqClient,
    GroqNotConfiguredError,
    GroqRateLimitError,
)
from app.services.groq.prompts import STRUCTURE_REPORT_PROMPT, VOXPATH_SYSTEM_PROMPT
from app.services.groq.safety_rules import (
    apply_safety_postprocessing,
    classify_intent_rule,
    detect_language_rule,
    extract_report_rule_fallback,
)
from app.services.maps.geo_service import find_nearby_reports


def _build_unconfigured_reply(
    lang: str,
    intent: str,
    suggested_action: str | None,
    nearby_items: list[dict[str, Any]],
    reason: str,
    service_status: str,
) -> dict[str, Any]:
    nearby_summary = ""
    if nearby_items:
        titles = ", ".join(r["title"] for r in nearby_items[:3])
        nearby_summary = (
            f" Based on local database records, there are {len(nearby_items)} nearby reports ({titles})."
        )

    if lang == "tanglish":
        display = (
            f"VOX AI live Groq model ippo unavailable-ah irukku ({reason}). "
            f"Aanalum local accessibility tools use pannalam.{nearby_summary}"
        )
        spoken = (
            f"VOX AI Groq service ippo connect aagala. Local database reports mattum check pannirukken.{nearby_summary}"
        )
    elif lang == "ta":
        display = (
            f"VOX AI Groq சேவை தற்போது கிடைக்கவில்லை ({reason}). "
            f"ஆனால் வரைபடம் மற்றும் அறிக்கை வசதிகளை நேரடியாகப் பயன்படுத்தலாம்.{nearby_summary}"
        )
        spoken = display
    else:
        display = (
            f"VOX AI cloud reasoning is currently {service_status} ({reason}). "
            f"You can still use Camera Detection, Accessibility Map, Obstacle Reporting, and Route Comparison.{nearby_summary}"
        )
        spoken = display

    return {
        "spoken_text": spoken,
        "display_text": display,
        "detected_language": lang,
        "intent": intent,
        "suggested_next_action": suggested_action,
        "follow_up_question": None,
        "structured_data": {"nearby_reports": nearby_items[:5]},
    }


async def process_chat_turn(
    db: Session,
    message: str,
    user_id: str | None,
    guest_session_id: str | None,
    conversation_id: str | None,
    preferred_language: str,
    latitude: float | None,
    longitude: float | None,
    visual_assist: bool,
    hearing_assist: bool,
) -> dict[str, Any]:
    settings = get_settings()
    conversation = None
    if conversation_id:
        conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conversation:
        conversation = Conversation(
            user_id=user_id,
            guest_session_id=guest_session_id,
            language=preferred_language,
            title=message[:80],
        )
        db.add(conversation)
        db.flush()

    user_msg = ConversationMessage(
        conversation_id=conversation.id,
        role="user",
        content=message,
        detected_language=detect_language_rule(message, preferred_language),
    )
    db.add(user_msg)
    db.flush()

    nearby_context: list[dict[str, Any]] = []
    if latitude is not None and longitude is not None:
        nearby_rows = find_nearby_reports(db, latitude, longitude, radius_meters=1000.0, limit=5)
        for report, dist in nearby_rows:
            nearby_context.append(
                {
                    "id": report.id,
                    "title": report.title,
                    "category": report.category,
                    "status": report.status,
                    "severity": report.severity,
                    "distance_m": round(dist, 1),
                    "is_sample": report.is_sample,
                }
            )

    history_rows = (
        db.query(ConversationMessage)
        .filter(ConversationMessage.conversation_id == conversation.id)
        .order_by(ConversationMessage.created_at.desc())
        .limit(8)
        .all()
    )
    history_rows.reverse()

    context_block = {
        "preferred_language": preferred_language,
        "accessibility_profile": {
            "visual_assist": visual_assist,
            "hearing_assist": hearing_assist,
        },
        "gps_provided": latitude is not None and longitude is not None,
        "coordinates": {"lat": latitude, "lng": longitude} if latitude is not None and longitude is not None else None,
        "nearby_database_reports": nearby_context,
    }

    messages_for_groq: list[dict[str, str]] = [
        {"role": "system", "content": VOXPATH_SYSTEM_PROMPT},
        {"role": "system", "content": f"REAL CONTEXT DATA (do not invent beyond this): {json.dumps(context_block)}"},
    ]
    for h in history_rows[:-1]:
        messages_for_groq.append({"role": h.role, "content": h.content})
    messages_for_groq.append({"role": "user", "content": message})

    client = GroqClient()
    service_status = "ok"
    error_detail = None
    model_used = settings.GROQ_MODEL

    try:
        raw_json = await client.chat_json(messages_for_groq)
        processed = apply_safety_postprocessing(raw_json, message, preferred_language)
        if nearby_context and "nearby_reports" not in processed["structured_data"]:
            processed["structured_data"]["nearby_reports"] = nearby_context
    except GroqNotConfiguredError as exc:
        service_status = "unconfigured"
        error_detail = str(exc)
        model_used = None
        detected_lang = detect_language_rule(message, preferred_language)
        intent, action = classify_intent_rule(message)
        processed = _build_unconfigured_reply(
            detected_lang, intent, action, nearby_context, "GROQ_API_KEY not set in backend/.env", "unconfigured"
        )
    except (GroqRateLimitError, GroqAPIError) as exc:
        logger.warning("Groq chat fallback triggered: %s", exc)
        service_status = "unavailable"
        error_detail = str(exc)
        model_used = None
        detected_lang = detect_language_rule(message, preferred_language)
        intent, action = classify_intent_rule(message)
        processed = _build_unconfigured_reply(
            detected_lang, intent, action, nearby_context, str(exc), "unavailable"
        )

    assistant_msg = ConversationMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=processed["display_text"],
        spoken_text=processed["spoken_text"],
        detected_language=processed["detected_language"],
        intent=processed["intent"],
        suggested_action=processed["suggested_next_action"],
        structured_data=processed["structured_data"],
    )
    db.add(assistant_msg)
    db.commit()

    return {
        "conversation_id": conversation.id,
        "service_status": service_status,
        "model_used": model_used,
        "error_detail": error_detail,
        **processed,
    }


async def structure_report_with_ai(
    description: str,
    preferred_language: str,
    latitude: float | None,
    longitude: float | None,
) -> dict[str, Any]:
    client = GroqClient()
    if not client.is_configured:
        fallback = extract_report_rule_fallback(description)
        fallback["service_status"] = "unconfigured"
        fallback["note"] = "Structured using local rule fallback because GROQ_API_KEY is not configured."
        return fallback

    prompt_messages = [
        {"role": "system", "content": STRUCTURE_REPORT_PROMPT},
        {
            "role": "user",
            "content": json.dumps(
                {
                    "description": description,
                    "preferred_language": preferred_language,
                    "has_gps": latitude is not None and longitude is not None,
                }
            ),
        },
    ]
    try:
        parsed = await client.chat_json(prompt_messages, temperature=0.2)
        return {
            "category": str(parsed.get("category") or "other"),
            "title": str(parsed.get("title") or description[:80]),
            "description": str(parsed.get("description") or description),
            "severity": parsed.get("severity") if parsed.get("severity") in {"low", "medium", "high"} else "medium",
            "address_hint": parsed.get("address_hint"),
            "missing_fields": list(parsed.get("missing_fields") or []),
            "follow_up_questions": list(parsed.get("follow_up_questions") or []),
            "service_status": "ok",
            "note": None,
        }
    except (GroqRateLimitError, GroqAPIError) as exc:
        fallback = extract_report_rule_fallback(description)
        fallback["service_status"] = "unavailable"
        fallback["note"] = f"Fallback parser used ({exc})."
        return fallback
