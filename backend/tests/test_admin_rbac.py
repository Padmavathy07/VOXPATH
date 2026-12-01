def test_admin_rbac_and_moderation(client, user_headers, admin_headers):
    # Create report as normal user
    create_resp = client.post(
        "/api/reports",
        json={
            "category": "road_barrier",
            "title": "Unmarked barrier on Mount Road",
            "description": "Steel barricade blocking half of the pedestrian pavement.",
            "severity": "high",
            "latitude": 13.0650,
            "longitude": 80.2600,
            "source": "manual",
        },
        headers=user_headers,
    )
    assert create_resp.status_code == 201
    report_id = create_resp.json()["id"]

    # Unauthenticated & regular user must be denied admin operations
    assert client.get("/api/admin/dashboard").status_code == 401
    assert client.get("/api/admin/dashboard", headers=user_headers).status_code == 403
    assert client.get("/api/admin/reports", headers=user_headers).status_code == 403
    assert (
        client.post(f"/api/reports/{report_id}/verify", json={}, headers=user_headers).status_code
        == 403
    )

    # Admin can verify and then resolve
    verify_resp = client.post(
        f"/api/reports/{report_id}/verify",
        json={"notes": "Confirmed via field photo."},
        headers=admin_headers,
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["status"] == "verified"

    resolve_resp = client.patch(
        f"/api/admin/reports/{report_id}/status",
        json={"status": "resolved", "notes": "Barrier removed."},
        headers=admin_headers,
    )
    assert resolve_resp.status_code == 200
    assert resolve_resp.json()["status"] == "resolved"

    dash = client.get("/api/admin/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    assert dash.json()["totals"]["total_reports"] >= 1

    logs = client.get("/api/admin/logs", headers=admin_headers)
    assert logs.status_code == 200
    assert any(l["target_id"] == report_id for l in logs.json())
