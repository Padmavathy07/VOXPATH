import re
from typing import Any


VALID_INTENTS = {
    "obstacle_identification",
    "navigation_assistance",
    "accessibility_info",
    "obstacle_reporting",
    "report_status",
    "language_change",
    "camera_assistance",
    "general_accessibility",
    "route_comparison",
    "emergency_help",
}

TAMIL_UNICODE_RE = re.compile(r"[\u0B80-\u0BFF]")
TANGLISH_MARKERS = {
    "enna",
    "irukku",
    "irukka",
    "munnadi",
    "ungalukku",
    "konjam",
    "sollunga",
    "solluren",
    "panna",
    "pannunga",
    "poganum",
    "vazhi",
    "epdi",
    "enga",
    "illai",
    "aama",
    "venum",
    "theriyudhu",
    "vanakkam",
    "nandri",
    "thambi",
    "akka",
    "anna",
}

UNSAFE_PHRASES = [
    (re.compile(r"\b100%\s*safe\b", re.IGNORECASE), "reported without active alerts (please still proceed carefully)"),
    (re.compile(r"\bcompletely\s+safe\b", re.IGNORECASE), "currently showing no reported barriers, though conditions can change"),
    (re.compile(r"\bguaranteed\s+(?:safe|clear|obstacle[- ]free)\b", re.IGNORECASE), "supplementary information only — please proceed carefully"),
]


def detect_language_rule(text: str, fallback: str = "en") -> str:
    if TAMIL_UNICODE_RE.search(text):
        return "ta"
    tokens = set(re.findall(r"[a-zA-Z]+", text.lower()))
    if len(tokens & TANGLISH_MARKERS) >= 1:
        return "tanglish"
    return fallback if fallback in {"en", "ta", "tanglish"} else "en"


def classify_intent_rule(text: str) -> tuple[str, str | None]:
    lower = text.lower()
    if any(k in lower for k in ["emergency", "sos", "ambulance", "police", "help me", "hurt", "accident", "udavi", "ஆபத்து"]):
        return "emergency_help", "call_emergency_help"
    if any(k in lower for k in ["tamil", "tanglish", "english", "language", "mozhi", "தமிழ்"]):
        if "tamil" in lower or "தமிழ்" in lower:
            return "language_change", "switch_language_ta"
        if "tanglish" in lower:
            return "language_change", "switch_language_tanglish"
        return "language_change", "switch_language_en"
    if any(k in lower for k in ["camera", "scan", "photo", "video", "detect", "front of me", "munnadi enna", "முன்னாடி"]):
        return "camera_assistance", "open_camera"
    if any(k in lower for k in ["report", "pothole", "broken", "blocked", "construction", "debris", "barrier", "complaint", "குழி", "தடை"]):
        if any(k in lower for k in ["status", "verified", "update", "resolved", "check"]):
            return "report_status", "open_map"
        return "obstacle_reporting", "open_report"
    if any(k in lower for k in ["compare", "alternative route", "alternative", "another way", "better route", "vera vazhi"]):
        return "route_comparison", "open_routes"
    if any(k in lower for k in ["route", "navigate", "direction", "how to go", "walk to", "path to", "poganum", "vazhi"]):
        return "navigation_assistance", "open_routes"
    if any(k in lower for k in ["nearby", "around me", "map", "what obstacles", "reports near"]):
        return "obstacle_identification", "open_map"
    if any(k in lower for k in ["ramp", "tactile", "wheelchair", "braille", "elevator", "accessible"]):
        return "accessibility_info", "open_map"
    if any(k in lower for k in ["status", "verified", "my report"]):
        return "report_status", "open_map"
    return "general_accessibility", None


def sanitize_ai_text(text: str) -> str:
    cleaned = text.strip()
    for pattern, replacement in UNSAFE_PHRASES:
        cleaned = pattern.sub(replacement, cleaned)
    return cleaned


def apply_safety_postprocessing(payload: dict[str, Any], user_text: str, fallback_lang: str) -> dict[str, Any]:
    intent = payload.get("intent")
    if intent not in VALID_INTENTS:
        intent, default_action = classify_intent_rule(user_text)
    else:
        _, default_action = classify_intent_rule(user_text)

    detected_lang = payload.get("detected_language")
    if detected_lang not in {"en", "ta", "tanglish"}:
        detected_lang = detect_language_rule(user_text, fallback_lang)

    spoken_text = sanitize_ai_text(str(payload.get("spoken_text") or payload.get("display_text") or ""))
    display_text = sanitize_ai_text(str(payload.get("display_text") or spoken_text))

    if intent == "emergency_help" and "112" not in display_text and "emergency" not in display_text.lower():
        note = " Note: VOXPATH cannot directly dispatch emergency responders. Please dial your local emergency number (e.g., 112 or 108 in India)."
        display_text += note
        spoken_text += note

    return {
        "spoken_text": spoken_text,
        "display_text": display_text,
        "detected_language": detected_lang,
        "intent": intent,
        "suggested_next_action": payload.get("suggested_next_action") or default_action,
        "follow_up_question": payload.get("follow_up_question"),
        "structured_data": payload.get("structured_data") if isinstance(payload.get("structured_data"), dict) else {},
    }


def extract_report_rule_fallback(description: str) -> dict[str, Any]:
    lower = description.lower()
    category = "other"
    if "pothole" in lower or "pit" in lower or "drain" in lower or "குழி" in lower:
        category = "pothole"
    elif "construction" in lower or "cement" in lower or "bricks" in lower or "debris" in lower or "sand" in lower:
        category = "construction_materials"
    elif "barrier" in lower or "barricade" in lower or "cone" in lower:
        category = "road_barrier"
    elif "footpath" in lower or "sidewalk" in lower or "blocked" in lower or "parked" in lower:
        category = "blocked_footpath"
    elif "stair" in lower or "step" in lower:
        category = "stairs"
    elif "ramp" in lower:
        category = "ramp"
    elif "bicycle" in lower or "bike" in lower:
        category = "bicycle"

    severity = "medium"
    if any(k in lower for k in ["deep", "danger", "completely blocked", "urgent", "broken", "open drain", "high"]):
        severity = "high"
    elif any(k in lower for k in ["minor", "small", "ramp", "low"]):
        severity = "low"

    missing = []
    questions = []
    if len(description.strip()) < 20:
        missing.append("more_detail")
        questions.append("Could you describe how much of the walkway is affected?")
    missing.append("gps_location")
    questions.append("Please confirm your GPS location or pick the exact spot on the map.")

    short_title = description.strip().split(".")[0][:90]
    if len(short_title) < 6:
        short_title = f"Reported {category.replace('_', ' ')}"

    return {
        "category": category,
        "title": short_title,
        "description": description.strip(),
        "severity": severity,
        "address_hint": None,
        "missing_fields": missing,
        "follow_up_questions": questions,
    }
