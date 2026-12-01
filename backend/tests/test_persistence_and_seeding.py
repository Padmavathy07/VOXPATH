from app.database.seed_demo import SEED_MARKER_KEY, seed_demo_data
from app.models.report import AccessibilityReport
from app.models.system import AppMeta
from tests.conftest import TestSessionLocal


def test_seed_runs_once_and_live_reports_persist_across_restarts(client):
    db = TestSessionLocal()
    try:
        marker = db.query(AppMeta).filter(AppMeta.key == SEED_MARKER_KEY).first()
        assert marker is not None
        assert marker.value == "true"

        sample_count_before = (
            db.query(AccessibilityReport)
            .filter(AccessibilityReport.is_sample.is_(True))
            .count()
        )
        assert sample_count_before == 8

        # Calling seed_demo_data again (simulating server restart) must NOT re-seed
        ran_again = seed_demo_data(db)
        assert ran_again is False

        sample_count_after = (
            db.query(AccessibilityReport)
            .filter(AccessibilityReport.is_sample.is_(True))
            .count()
        )
        assert sample_count_after == sample_count_before
    finally:
        db.close()

    # Submit a live report and verify sample vs live separation
    create_resp = client.post(
        "/api/reports",
        json={
            "category": "blocked_footpath",
            "title": "Live test obstruction on Cathedral Road",
            "description": "Live user-submitted barrier for persistence check.",
            "severity": "medium",
            "latitude": 13.0499,
            "longitude": 80.2544,
            "source": "manual",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["is_sample"] is False

    # Query with include_sample=false should return live reports without sample data
    live_only = client.get("/api/map/reports?include_sample=false")
    assert live_only.status_code == 200
    items = live_only.json()
    assert any(r["id"] == created["id"] for r in items)
    assert all(r["is_sample"] is False for r in items)
