"""Pydantic request/response schemas.

Response models use camelCase aliases so JSON matches the existing frontend
types in src/data/mock.ts (responseTime, uptime30d, lastChecked, ...).
"""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


# ---------- Auth ----------
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # access token lifetime, seconds


class UserOut(CamelModel):
    id: str
    full_name: str
    email: EmailStr
    is_active: bool
    plan: str
    created_at: datetime


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


# ---------- Monitors ----------
MonitorType = Literal["https", "http", "api", "keyword", "port"]
ALLOWED_INTERVALS = (30, 60, 300, 600, 1800)


class MonitorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    url: str = Field(min_length=3, max_length=2048)
    monitor_type: MonitorType = "https"
    monitoring_interval: int = 300
    timeout: int = Field(default=10, ge=2, le=30)
    expected_status_code: int = Field(default=200, ge=100, le=599)
    keyword: str | None = Field(default=None, max_length=200)
    region: str = Field(default="Frankfurt", max_length=60)


class MonitorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    url: str | None = Field(default=None, min_length=3, max_length=2048)
    monitor_type: MonitorType | None = None
    monitoring_interval: int | None = None
    timeout: int | None = Field(default=None, ge=2, le=30)
    expected_status_code: int | None = Field(default=None, ge=100, le=599)
    keyword: str | None = Field(default=None, max_length=200)
    region: str | None = Field(default=None, max_length=60)


class MonitorOut(CamelModel):
    """Matches the frontend Monitor type in src/data/mock.ts."""
    id: str
    name: str
    url: str
    type: str
    status: str  # online | offline | degraded | paused | pending
    response_time: float | None = None
    uptime_30d: float | None = Field(default=None, alias="uptime30d")
    last_checked: datetime | None = None
    interval_seconds: int
    region: str
    ssl_days_left: int | None = None
    checks_today: int = 0
    spark: list[float] = []
    timeout: int
    expected_status_code: int
    keyword: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class HistoryPoint(CamelModel):
    id: str
    status: str
    response_time: float | None
    status_code: int | None
    error_message: str | None
    checked_at: datetime


class MonitorStats(CamelModel):
    monitor_id: str
    range: str
    total_checks: int
    successful_checks: int
    failed_checks: int
    uptime_percent: float | None  # None when there is no data (never fake 100%)
    downtime_percent: float | None
    avg_response_time: float | None
    min_response_time: float | None
    max_response_time: float | None
    p95_response_time: float | None


# ---------- Incidents ----------
class IncidentEventOut(CamelModel):
    title: str
    detail: str | None
    created_at: datetime


class IncidentOut(CamelModel):
    id: str
    title: str
    description: str | None
    incident_type: str
    severity: str
    status: str  # investigating | identified | monitoring | resolved
    monitor_id: str
    monitor_name: str
    started_at: datetime
    resolved_at: datetime | None
    acknowledged_at: datetime | None
    duration_seconds: int
    timeline: list[IncidentEventOut] = []


class IncidentUpdate(BaseModel):
    status: Literal["investigating", "identified", "monitoring", "resolved"] | None = None
    description: str | None = Field(default=None, max_length=2000)


# ---------- Notifications ----------
class NotificationOut(CamelModel):
    id: str
    title: str
    message: str
    notification_type: str
    monitor_id: str | None
    is_read: bool
    created_at: datetime


class NotificationSettingsOut(CamelModel):
    email_notifications: bool
    incident_alerts: bool
    recovery_alerts: bool
    ssl_expiry_alerts: bool
    slow_response_alerts: bool
    weekly_report: bool


class NotificationSettingsUpdate(BaseModel):
    email_notifications: bool | None = None
    incident_alerts: bool | None = None
    recovery_alerts: bool | None = None
    ssl_expiry_alerts: bool | None = None
    slow_response_alerts: bool | None = None
    weekly_report: bool | None = None


# ---------- Status pages ----------
class StatusPageCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    slug: str | None = Field(default=None, max_length=80, pattern=r"^[a-z0-9-]+$")
    description: str | None = Field(default=None, max_length=1000)
    is_public: bool = True
    monitor_ids: list[str] = []


class StatusPageUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    is_public: bool | None = None
    monitor_ids: list[str] | None = None


class StatusPageOut(CamelModel):
    id: str
    title: str
    slug: str
    description: str | None
    is_public: bool
    monitor_ids: list[str] = []
    created_at: datetime


class PublicServiceOut(CamelModel):
    name: str
    url: str
    status: str
    uptime_30d: float | None = Field(default=None, alias="uptime30d")
    history_90d: list[int] = Field(alias="history90d")  # 0=up, 1=degraded, 2=down — matches frontend bars


class PublicStatusOut(CamelModel):
    title: str
    slug: str
    description: str | None
    overall_status: str  # operational | degraded | partial_outage | no_data
    services: list[PublicServiceOut]
    active_incidents: list[IncidentOut]
    recent_incidents: list[IncidentOut]
    updated_at: datetime
