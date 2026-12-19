"""Monitoring engine, SSRF, incident lifecycle, uptime math (no real network)."""
from types import SimpleNamespace

import httpx
import pytest

from app.models import Incident, Monitor, Notification, User
from app.monitoring.checker import CheckOutcome, run_check
from app.monitoring.url_safety import UnsafeURLError, is_public_ip, validate_url
from app.services import analytics
from app.services.monitoring_service import record_result


@pytest.fixture(autouse=True)
def public_dns(monkeypatch):
    monkeypatch.setattr("app.monitoring.url_safety.resolve_host",
                        lambda host: ["93.184.216.34"])


def _monitor(**kw):
    base = dict(url="https://example.com", monitor_type="https", timeout=5,
                expected_status_code=200, keyword=None)
    base.update(kw)
    return SimpleNamespace(**base)


def test_is_public_ip():
    assert is_public_ip("93.184.216.34")
    assert is_public_ip("8.8.8.8")
    for ip in ("127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.0.1",
               "169.254.169.254", "0.0.0.0", "::1", "fe80::1", "fd00::1",
               "224.0.0.1", "100.64.0.1", "not-an-ip"):
        assert not is_public_ip(ip), ip


def test_validate_url_blocks_private_dns(monkeypatch):
    # DNS rebinding: public-looking hostname resolving to a private address.
    monkeypatch.setattr("app.monitoring.url_safety.resolve_host", lambda host: ["192.168.1.10"])
    with pytest.raises(UnsafeURLError):
        validate_url("https://evil.example.com")


def test_check_success_and_slow():
    transport = httpx.MockTransport(lambda req: httpx.Response(200, text="ok"))
    outcome = run_check(_monitor(), transport=transport)
    assert outcome.status == "up" and outcome.status_code == 200
    assert outcome.response_time_ms is not None


def test_check_wrong_status_and_keyword():
    transport = httpx.MockTransport(lambda req: httpx.Response(502, text="bad gateway"))
    outcome = run_check(_monitor(), transport=transport)
    assert outcome.status == "down" and outcome.status_code == 502

    transport = httpx.MockTransport(lambda req: httpx.Response(200, text="hello world"))
    assert run_check(_monitor(monitor_type="keyword", keyword="missing"),
                     transport=transport).status == "down"
    assert run_check(_monitor(monitor_type="keyword", keyword="HELLO"),
                     transport=transport).status == "up"


def test_check_redirect_to_private_is_blocked():
    def handler(req):
        return httpx.Response(302, headers={"location": "http://127.0.0.1/admin"})
    outcome = run_check(_monitor(), transport=httpx.MockTransport(handler))
    assert outcome.status == "down"
    assert "private" in outcome.error_message or "restricted" in outcome.error_message


def test_check_timeout():
    def handler(req):
        raise httpx.ConnectTimeout("slow", request=req)
    outcome = run_check(_monitor(), transport=httpx.MockTransport(handler))
    assert outcome.status == "down" and "timed out" in outcome.error_message


def _db_monitor(db):
    user = User(full_name="Muzammil", email="m@example.com", hashed_password="x")
    db.add(user)
    db.flush()
    monitor = Monitor(user_id=user.id, name="Main Website", url="https://example.com",
                      monitor_type="https", monitoring_interval=300)
    db.add(monitor)
    db.commit()
    return user, monitor


def test_incident_opens_after_threshold_and_recovers(db):
    user, monitor = _db_monitor(db)
    down = CheckOutcome("down", None, 502, "Expected HTTP 200, got HTTP 502.")
    record_result(db, monitor, down)
    assert db.query(Incident).count() == 0  # one failure is not an incident yet

    record_result(db, monitor, down)
    incidents = db.query(Incident).all()
    assert len(incidents) == 1 and incidents[0].status == "investigating"
    assert db.query(Notification).filter_by(notification_type="downtime").count() == 1

    record_result(db, monitor, down)  # still down: no duplicate incident
    assert db.query(Incident).count() == 1

    record_result(db, monitor, CheckOutcome("up", 110.0, 200, None))
    incident = db.query(Incident).one()
    assert incident.status == "resolved" and incident.resolved_at is not None
    assert len(incident.events) >= 3  # detected, still down, recovered
    assert db.query(Notification).filter_by(notification_type="recovery").count() == 1
    assert monitor.last_status == "online"


def test_uptime_math_and_empty_period(db):
    _user, monitor = _db_monitor(db)
    empty = analytics.monitor_stats(db, monitor, "30d")
    assert empty["total_checks"] == 0
    assert empty["uptime_percent"] is None  # never fake 100% with no data

    for _ in range(3):
        record_result(db, monitor, CheckOutcome("up", 100.0, 200, None))
    record_result(db, monitor, CheckOutcome("down", None, 500, "boom"))
    stats = analytics.monitor_stats(db, monitor, "30d")
    assert stats["total_checks"] == 4
    assert stats["uptime_percent"] == 75.0
    assert stats["downtime_percent"] == 25.0
    assert stats["avg_response_time"] == 100.0
