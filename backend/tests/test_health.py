def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["app"] == "VOXPATH"
    assert "uptime_seconds" in data
    assert "timestamp" in data
    assert data["database"]["connected"] is True
    assert "live_reports_count" in data["database"]
    assert "sample_reports_count" in data["database"]
    assert "ai" in data
    assert "vision" in data
    assert "supported_class_count" in data["vision"]
    assert "routing" in data
    assert "reachable" in data["routing"]
