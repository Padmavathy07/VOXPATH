import io
from PIL import Image
from app.services.vision.base import BaseVisionDetector, VisionStatus
import app.services.vision.service as vision_service


from app.services.vision.class_mapping import CLASS_TO_OBSTACLE, map_class_to_obstacle


def test_vision_status_and_detect_schema(client):
    status_resp = client.get("/api/vision/status")
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    assert "available" in status_data
    assert "backend" in status_data
    assert "Does not detect potholes" in status_data["message"]

    # Unsupported non-COCO hazard labels must NOT be claimed in COCO mapping
    assert "pothole" not in CLASS_TO_OBSTACLE
    assert "tactile_paving" not in CLASS_TO_OBSTACLE
    assert map_class_to_obstacle("car")["category"] == "vehicle"

    # Invalid file rejection
    bad_resp = client.post(
        "/api/vision/detect",
        files={"file": ("not_image.txt", b"hello", "text/plain")},
    )
    assert bad_resp.status_code == 400

    # Valid JPEG image smoke test with continuous mode flag log_detection=false
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), color=(220, 220, 220)).save(buf, format="JPEG")
    det_resp = client.post(
        "/api/vision/detect",
        files={"file": ("frame.jpg", buf.getvalue(), "image/jpeg")},
        data={
            "latitude": "13.0418",
            "longitude": "80.2341",
            "confidence_threshold": "0.5",
            "log_detection": "false",
        },
    )
    assert det_resp.status_code == 200
    body = det_resp.json()
    assert "detections" in body
    assert "safety_notice" in body
    assert body["available"] is True


def test_vision_unavailable_returns_honest_response(client, monkeypatch):
    class UnavailableDetector(BaseVisionDetector):
        def status(self) -> VisionStatus:
            return VisionStatus(
                available=False,
                backend="mock_missing",
                model_path="missing.pt",
                message="Weights missing",
                supported_classes=[],
            )

        def detect(self, image, conf_threshold, iou_threshold):
            return []

    monkeypatch.setattr(vision_service, "get_vision_detector", lambda force_reload=False: UnavailableDetector())

    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(100, 100, 100)).save(buf, format="PNG")
    resp = client.post(
        "/api/vision/detect",
        files={"file": ("test.png", buf.getvalue(), "image/png")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["available"] is False
    assert body["detections"] == []
    assert "does not generate simulated detections" in body["message"]
