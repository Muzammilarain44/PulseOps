import os
import tempfile

# Must be set before the app imports its settings/engine.
_tmp = tempfile.mkdtemp(prefix="pulseops-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-1234"
os.environ["MONITORING_ENABLED"] = "false"
os.environ["ENVIRONMENT"] = "test"

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base, SessionLocal, engine
from app.main import app
from app.monitoring.checker import CheckOutcome
from app.services.monitoring_service import record_result


@pytest.fixture(autouse=True)
def clean_db():
    from app.api import deps
    deps._attempts.clear()  # auth rate limiter is per-IP; reset between tests
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def db():
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture(autouse=True)
def fake_immediate_check(monkeypatch):
    """Monitor creation/resume runs an immediate check; in tests record a
    successful result instead of touching the real network."""
    def _fake(db, monitor, transport=None):
        return record_result(db, monitor, CheckOutcome("up", 120.0, 200, None))

    monkeypatch.setattr("app.api.v1.monitors.check_monitor", _fake)


def register_and_login(client, email="muzammil@example.com", password="strong-password-1"):
    r = client.post("/api/v1/auth/register",
                    json={"full_name": "Muzammil", "email": email, "password": password})
    assert r.status_code == 201, r.text
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    tokens = r.json()
    return {"Authorization": f"Bearer {tokens['access_token']}"}, tokens


@pytest.fixture()
def auth(client):
    headers, _ = register_and_login(client)
    return headers
