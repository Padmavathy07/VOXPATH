from app.services.groq.client import GroqClient


def test_ai_chat_unconfigured_fallback_and_intent(client):
    # Without GROQ_API_KEY, chat returns honest unconfigured status and local data
    resp = client.post(
        "/api/ai/chat",
        json={
            "message": "Enakku munnadi enna irukku?",
            "preferred_language": "tanglish",
            "latitude": 13.0418,
            "longitude": 80.2341,
            "guest_session_id": "test-guest-1",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["service_status"] == "unconfigured"
    assert body["detected_language"] == "tanglish"
    assert body["intent"] == "camera_assistance"
    assert body["conversation_id"]

    intent_resp = client.post(
        "/api/ai/intent",
        json={"text": "Alternative route irukka?", "preferred_language": "tanglish"},
    )
    assert intent_resp.status_code == 200
    assert intent_resp.json()["intent"] == "route_comparison"

    struct_resp = client.post(
        "/api/ai/structure-report",
        json={
            "description": "Deep broken drainage pothole blocking the footpath near bus stand",
            "preferred_language": "en",
        },
    )
    assert struct_resp.status_code == 200
    assert struct_resp.json()["category"] == "pothole"
    assert struct_resp.json()["severity"] == "high"


def test_ai_chat_mocked_groq_with_safety_postprocessing(client, monkeypatch):
    async def fake_chat_json(self, messages, temperature=None, max_retries=2):
        return {
            "spoken_text": "Footpath ahead is 100% safe and clear.",
            "display_text": "Footpath ahead is 100% safe and clear.",
            "detected_language": "en",
            "intent": "navigation_assistance",
            "suggested_next_action": "open_routes",
            "follow_up_question": None,
            "structured_data": {},
        }

    monkeypatch.setattr(GroqClient, "chat_json", fake_chat_json)
    monkeypatch.setattr(GroqClient, "is_configured", property(lambda self: True))

    resp = client.post(
        "/api/ai/chat",
        json={
            "message": "Is the route to Central clear?",
            "preferred_language": "en",
            "guest_session_id": "test-guest-2",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["service_status"] == "ok"
    # Safety post-processor must rewrite "100% safe"
    assert "100% safe" not in body["display_text"].lower()
    assert "100% safe" not in body["spoken_text"].lower()
