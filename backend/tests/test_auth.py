def test_register_login_me_and_logout_revocation(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "newtraveller@example.com",
            "password": "StrongPassword123!",
            "full_name": "Karthik R",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "newtraveller@example.com"
    assert me.json()["role"] == "user"

    # Invalid password fails
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "newtraveller@example.com", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    # Logout revokes token
    out = client.post("/api/auth/logout", headers=headers)
    assert out.status_code == 200

    me_after_logout = client.get("/api/auth/me", headers=headers)
    assert me_after_logout.status_code == 401
