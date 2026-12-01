import io
from PIL import Image


def test_report_lifecycle_duplicate_and_evidence(client, user_headers):
    # 1. Guest/Camera AI report is never auto-verified
    create_resp = client.post(
        "/api/reports",
        json={
            "category": "pothole",
            "title": "Large pothole at Mylapore corner",
            "description": "Deep pothole near curb ramp obstructing walking path.",
            "severity": "high",
            "latitude": 13.0310,
            "longitude": 80.2680,
            "address_hint": "Mylapore Corner",
            "source": "camera_ai",
            "ai_confidence": 0.87,
        },
        headers=user_headers,
    )
    assert create_resp.status_code == 201
    rep = create_resp.json()
    assert rep["status"] == "pending_verification"
    assert rep["is_sample"] is False
    report_id = rep["id"]

    # 2. Duplicate detection within 50m & same category returns 409
    dup_resp = client.post(
        "/api/reports",
        json={
            "category": "pothole",
            "title": "Same pothole near corner",
            "description": "Duplicate pothole report right next to the first one.",
            "severity": "high",
            "latitude": 13.03105,
            "longitude": 80.26805,
            "source": "manual",
        },
        headers=user_headers,
    )
    assert dup_resp.status_code == 409

    # 3. Owner can PATCH their report
    patch_resp = client.patch(
        f"/api/reports/{report_id}",
        json={"title": "Updated pothole at Mylapore corner"},
        headers=user_headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["title"] == "Updated pothole at Mylapore corner"

    # 4. Community flag increments flag_count
    flag_resp = client.post(
        f"/api/reports/{report_id}/flag",
        json={"notes": "Needs urgent inspection"},
    )
    assert flag_resp.status_code == 200
    assert flag_resp.json()["flag_count"] == 1

    # 5. Evidence upload requires consent
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=(15, 36, 71)).save(buf, format="PNG")
    png_bytes = buf.getvalue()

    no_consent = client.post(
        f"/api/reports/{report_id}/evidence",
        files={"file": ("ev.png", png_bytes, "image/png")},
        data={"user_consented": "false"},
        headers=user_headers,
    )
    assert no_consent.status_code == 400

    with_consent = client.post(
        f"/api/reports/{report_id}/evidence",
        files={"file": ("ev.png", png_bytes, "image/png")},
        data={"user_consented": "true"},
        headers=user_headers,
    )
    assert with_consent.status_code == 201
    assert with_consent.json()["user_consented"] is True
