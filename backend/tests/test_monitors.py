import pytest

from tests.conftest import register_and_login


@pytest.fixture(autouse=True)
def public_dns(monkeypatch):
    """URL validation resolves DNS; return a public IP in tests."""
    monkeypatch.setattr("app.monitoring.url_safety.resolve_host",
                        lambda host: ["93.184.216.34"])


def _create(client, headers, **overrides):
    payload = {"name": "Main Website", "url": "https://example.com",
               "monitor_type": "https", "monitoring_interval": 300}
    payload.update(overrides)
    return client.post("/api/v1/monitors", json=payload, headers=headers)


def test_monitor_crud_pause_resume(client, auth):
    r = _create(client, auth)
    assert r.status_code == 201, r.text
    monitor = r.json()
    # First check runs in the background; creation returns immediately.
    assert monitor["status"] in ("pending", "online")
    fetched = client.get(f"/api/v1/monitors/{monitor['id']}", headers=auth).json()
    assert fetched["status"] == "online"  # background (mocked) check recorded
    assert monitor["type"] == "HTTPS"
    assert monitor["intervalSeconds"] == 300
    mid = monitor["id"]

    assert len(client.get("/api/v1/monitors", headers=auth).json()) == 1

    r = client.put(f"/api/v1/monitors/{mid}", headers=auth, json={"name": "Renamed"})
    assert r.status_code == 200 and r.json()["name"] == "Renamed"

    r = client.post(f"/api/v1/monitors/{mid}/pause", headers=auth)
    assert r.json()["status"] == "paused"
    assert client.post(f"/api/v1/monitors/{mid}/check", headers=auth).status_code == 409

    r = client.post(f"/api/v1/monitors/{mid}/resume", headers=auth)
    assert r.status_code == 200
    fetched = client.get(f"/api/v1/monitors/{mid}", headers=auth).json()
    assert fetched["status"] == "online"

    history = client.get(f"/api/v1/monitors/{mid}/history", headers=auth).json()
    assert len(history) >= 2 and history[0]["status"] == "up"

    stats = client.get(f"/api/v1/monitors/{mid}/stats?range=30d", headers=auth).json()
    assert stats["uptimePercent"] == 100.0 and stats["totalChecks"] >= 2

    assert client.delete(f"/api/v1/monitors/{mid}", headers=auth).status_code == 204
    assert client.get(f"/api/v1/monitors/{mid}", headers=auth).status_code == 404


def test_monitor_validation(client, auth):
    assert _create(client, auth, monitoring_interval=45).status_code == 422
    assert _create(client, auth, monitor_type="keyword", keyword=None).status_code == 422
    assert _create(client, auth, url="ftp://example.com").status_code == 422
    assert _create(client, auth, url="https://user:pass@example.com").status_code == 422


def test_ssrf_urls_rejected(client, auth):
    for url in ("http://localhost/admin", "http://127.0.0.1/", "http://10.0.0.5/",
                "http://192.168.1.1/", "http://169.254.169.254/latest/meta-data/",
                "http://[::1]/", "http://metadata.google.internal/"):
        r = _create(client, auth, url=url)
        assert r.status_code == 422, url


def test_user_data_isolation(client, auth):
    mid = _create(client, auth).json()["id"]
    other_headers, _ = register_and_login(client, email="other@example.com")
    assert client.get("/api/v1/monitors", headers=other_headers).json() == []
    assert client.get(f"/api/v1/monitors/{mid}", headers=other_headers).status_code == 404
    assert client.delete(f"/api/v1/monitors/{mid}", headers=other_headers).status_code == 404
    assert client.get("/api/v1/dashboard/overview", headers=other_headers).json()["totalMonitors"] == 0
