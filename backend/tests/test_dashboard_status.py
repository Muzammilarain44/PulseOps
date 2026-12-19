import pytest

from tests.conftest import register_and_login


@pytest.fixture(autouse=True)
def public_dns(monkeypatch):
    monkeypatch.setattr("app.monitoring.url_safety.resolve_host",
                        lambda host: ["93.184.216.34"])


def test_dashboard_empty_state_is_honest(client, auth):
    body = client.get("/api/v1/dashboard/overview", headers=auth).json()
    assert body["totalMonitors"] == 0
    assert body["overallUptime"] is None  # no data -> null, not fake 100%
    charts = client.get("/api/v1/dashboard/charts?range=7d", headers=auth).json()
    assert len(charts["series"]) == 28
    assert all(p["uptime"] is None for p in charts["series"])


def test_dashboard_and_analytics_with_data(client, auth):
    client.post("/api/v1/monitors", headers=auth,
                json={"name": "Main Website", "url": "https://example.com",
                      "monitor_type": "https", "monitoring_interval": 300})
    body = client.get("/api/v1/dashboard/overview", headers=auth).json()
    assert body["totalMonitors"] == 1 and body["onlineMonitors"] == 1
    assert body["overallUptime"] == 100.0 and body["totalChecks"] == 1

    for path in ("/api/v1/analytics/overview", "/api/v1/analytics/uptime",
                 "/api/v1/analytics/response-time", "/api/v1/analytics/downtime",
                 "/api/v1/analytics/history", "/api/v1/analytics/by-monitor",
                 "/api/v1/dashboard/performance", "/api/v1/dashboard/recent-incidents"):
        r = client.get(path, headers=auth)
        assert r.status_code == 200, path


def test_notifications_and_settings(client, auth):
    prefs = client.get("/api/v1/settings/notifications", headers=auth).json()
    assert prefs["incidentAlerts"] is True and prefs["slowResponseAlerts"] is False
    updated = client.put("/api/v1/settings/notifications", headers=auth,
                         json={"slow_response_alerts": True}).json()
    assert updated["slowResponseAlerts"] is True
    assert client.get("/api/v1/notifications", headers=auth).json() == []


def test_public_status_page(client, auth):
    mid = client.post("/api/v1/monitors", headers=auth,
                      json={"name": "Main Website", "url": "https://example.com",
                            "monitor_type": "https", "monitoring_interval": 300}).json()["id"]
    page = client.post("/api/v1/status-pages", headers=auth,
                       json={"title": "PulseOps Status", "monitor_ids": [mid]}).json()
    assert page["slug"] == "pulseops-status"

    # Public: no auth header needed, and no account data leaks.
    r = client.get("/api/v1/status/pulseops-status")
    assert r.status_code == 200
    body = r.json()
    assert body["overallStatus"] == "operational"
    assert body["services"][0]["name"] == "Main Website"
    assert len(body["services"][0]["history90d"]) == 90
    assert "email" not in str(body).lower()

    # Another user cannot attach my monitor to their page.
    other, _ = register_and_login(client, email="other@example.com")
    r = client.post("/api/v1/status-pages", headers=other,
                    json={"title": "Evil", "monitor_ids": [mid]})
    assert r.status_code == 422

    # Private pages are not publicly visible.
    client.put(f"/api/v1/status-pages/{page['id']}", headers=auth, json={"is_public": False})
    assert client.get("/api/v1/status/pulseops-status").status_code == 404


def test_health_and_docs(client):
    assert client.get("/health").json()["database"] == "ok"
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/docs").status_code == 200
