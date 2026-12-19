from tests.conftest import register_and_login


def test_register_login_me(client):
    headers, tokens = register_and_login(client)
    assert tokens["token_type"] == "bearer"
    r = client.get("/api/v1/auth/me", headers=headers)
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == "muzammil@example.com"
    assert body["fullName"] == "Muzammil"
    assert "hashedPassword" not in body and "hashed_password" not in body


def test_register_duplicate_email_rejected(client):
    register_and_login(client)
    r = client.post("/api/v1/auth/register",
                    json={"full_name": "Other", "email": "muzammil@example.com",
                          "password": "strong-password-2"})
    assert r.status_code == 409


def test_register_weak_password_and_bad_email(client):
    assert client.post("/api/v1/auth/register",
                       json={"full_name": "A B", "email": "a@b.com", "password": "short"}
                       ).status_code == 422
    assert client.post("/api/v1/auth/register",
                       json={"full_name": "A B", "email": "not-an-email",
                             "password": "strong-password-1"}).status_code == 422


def test_login_wrong_password(client):
    register_and_login(client)
    r = client.post("/api/v1/auth/login",
                    json={"email": "muzammil@example.com", "password": "wrong-password"})
    assert r.status_code == 401


def test_protected_route_requires_token(client):
    assert client.get("/api/v1/monitors").status_code == 401
    assert client.get("/api/v1/dashboard/overview").status_code == 401
    assert client.get("/api/v1/auth/me",
                      headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_refresh_rotation_and_logout(client):
    _headers, tokens = register_and_login(client)
    r = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r.status_code == 200
    new_tokens = r.json()
    assert new_tokens["refresh_token"] != tokens["refresh_token"]
    # Old refresh token is revoked after rotation.
    assert client.post("/api/v1/auth/refresh",
                       json={"refresh_token": tokens["refresh_token"]}).status_code == 401
    # Logout revokes the current one.
    assert client.post("/api/v1/auth/logout",
                       json={"refresh_token": new_tokens["refresh_token"]}).status_code == 204
    assert client.post("/api/v1/auth/refresh",
                       json={"refresh_token": new_tokens["refresh_token"]}).status_code == 401


def test_change_password_revokes_sessions(client):
    headers, tokens = register_and_login(client)
    r = client.post("/api/v1/auth/change-password", headers=headers,
                    json={"current_password": "strong-password-1",
                          "new_password": "even-stronger-2"})
    assert r.status_code == 204
    assert client.post("/api/v1/auth/refresh",
                       json={"refresh_token": tokens["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/login",
                       json={"email": "muzammil@example.com",
                             "password": "even-stronger-2"}).status_code == 200
