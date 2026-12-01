def test_map_reports_nearby_haversine_and_clusters(client):
    all_resp = client.get("/api/map/reports")
    assert all_resp.status_code == 200
    all_items = all_resp.json()
    assert len(all_items) >= 8
    assert any(item["is_sample"] is True for item in all_items)

    # Filter around T. Nagar (13.0418, 80.2341) within 1500m
    nearby = client.get("/api/map/nearby?lat=13.0418&lng=80.2341&radius_m=1500")
    assert nearby.status_code == 200
    nearby_items = nearby.json()
    assert len(nearby_items) >= 1
    distances = [item["distance_m"] for item in nearby_items]
    assert distances == sorted(distances)
    assert all(d <= 1500.0 for d in distances)

    # Clusters endpoint
    clusters_resp = client.get("/api/map/clusters?precision=2")
    assert clusters_resp.status_code == 200
    assert len(clusters_resp.json()["clusters"]) >= 1
