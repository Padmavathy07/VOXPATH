def test_user_preferences_persistence_and_saved_locations(client, user_headers):
    get_resp = client.get("/api/users/preferences", headers=user_headers)
    assert get_resp.status_code == 200
    prefs = get_resp.json()
    assert prefs["language"] == "tanglish"

    updated_payload = {
        **prefs,
        "visual_assist": True,
        "hearing_assist": True,
        "language": "ta",
        "speech_rate": 1.3,
        "text_size": "large",
        "high_contrast": True,
    }
    put_resp = client.put("/api/users/preferences", json=updated_payload, headers=user_headers)
    assert put_resp.status_code == 200
    saved = put_resp.json()
    assert saved["hearing_assist"] is True
    assert saved["language"] == "ta"
    assert saved["speech_rate"] == 1.3
    assert saved["high_contrast"] is True

    # Saved locations CRUD
    loc_resp = client.post(
        "/api/users/saved-locations",
        json={
            "label": "Central Station",
            "address": "Chennai Central",
            "latitude": 13.0827,
            "longitude": 80.2755,
        },
        headers=user_headers,
    )
    assert loc_resp.status_code == 201
    loc_id = loc_resp.json()["id"]

    list_resp = client.get("/api/users/saved-locations", headers=user_headers)
    assert any(l["id"] == loc_id for l in list_resp.json())

    del_resp = client.delete(f"/api/users/saved-locations/{loc_id}", headers=user_headers)
    assert del_resp.status_code == 204
