from app.services.routing.base import RawRouteOption, RoutingProviderError
from app.services.routing.osrm_provider import OSRMRoutingProvider


def test_route_compare_corridor_and_osrm_fallback(client, monkeypatch):
    # 1. Mocked OSRM route passing right through T. Nagar sample report (13.0418, 80.2341)
    async def fake_routes(self, origin_lat, origin_lng, dest_lat, dest_lng):
        return [
            RawRouteOption(
                summary="Via Pondy Bazaar",
                distance_m=1250.0,
                duration_s=900.0,
                geometry_geojson={
                    "type": "LineString",
                    "coordinates": [
                        [80.2320, 13.0400],
                        [80.2341, 13.0418],
                        [80.2400, 13.0450],
                    ],
                },
                steps=[
                    {
                        "instruction": "Start walking north onto Pondy Bazaar",
                        "maneuver_type": "depart",
                        "modifier": "north",
                        "name": "Pondy Bazaar",
                        "distance_m": 600.0,
                        "duration_s": 430.0,
                        "location": [80.2320, 13.0400],
                    },
                    {
                        "instruction": "Arrive at your destination",
                        "maneuver_type": "arrive",
                        "modifier": None,
                        "name": "",
                        "distance_m": 0.0,
                        "duration_s": 0.0,
                        "location": [80.2400, 13.0450],
                    },
                ],
            )
        ]

    monkeypatch.setattr(OSRMRoutingProvider, "get_pedestrian_routes", fake_routes)

    resp = client.post(
        "/api/routes/compare",
        json={
            "origin_lat": 13.0400,
            "origin_lng": 80.2320,
            "dest_lat": 13.0450,
            "dest_lng": 80.2400,
            "avoid_categories": ["construction_materials"],
            "prefer_ramps": True,
            "include_sample": True,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["routing_available"] is True
    assert len(data["routes"]) == 1
    assert data["routes"][0]["nearby_obstacles_count"] >= 1
    assert data["routes"][0]["sample_obstacles_count"] >= 1
    assert data["routes"][0]["verified_obstacles_count"] == 0
    assert len(data["routes"][0]["steps"]) == 2
    assert data["routes"][0]["steps"][0]["location"] == [80.2320, 13.0400]
    assert "does not mean a route is completely safe" in data["safety_disclaimer"]

    # 2. When routing provider fails, return routing_available=False without inventing routes
    async def fail_routes(self, origin_lat, origin_lng, dest_lat, dest_lng):
        raise RoutingProviderError("OSRM timeout")

    monkeypatch.setattr(OSRMRoutingProvider, "get_pedestrian_routes", fail_routes)

    fail_resp = client.post(
        "/api/routes/compare",
        json={
            "origin_lat": 13.0400,
            "origin_lng": 80.2320,
            "dest_lat": 13.0450,
            "dest_lng": 80.2400,
            "avoid_categories": [],
            "prefer_ramps": True,
            "include_sample": True,
        },
    )
    assert fail_resp.status_code == 200
    fail_data = fail_resp.json()
    assert fail_data["routing_available"] is False
    assert fail_data["routes"] == []
    assert len(fail_data["area_reports"]) >= 1
