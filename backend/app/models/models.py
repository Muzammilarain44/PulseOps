"""PulseOps database models (SQLAlchemy 2.0).

All timestamps are stored in UTC. Primary keys are UUID hex strings so the
API ids match the frontend's string ids.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _uuid() -> str:
    return uuid.uuid4().hex


def _now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, onupdate=_now, nullable=False
    )


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    plan: Mapped[str] = mapped_column(String(30), default="pro", nullable=False)

    monitors: Mapped[list["Monitor"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    notification_settings: Mapped["NotificationSettings | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False
    )
    status_pages: Mapped[list["StatusPage"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    user: Mapped[User] = relationship(back_populates="refresh_tokens")


class Monitor(TimestampMixin, Base):
    __tablename__ = "monitors"
    __table_args__ = (Index("ix_monitors_user_active", "user_id", "is_active"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    # https | http | api | keyword | port
    monitor_type: Mapped[str] = mapped_column(String(20), default="https", nullable=False)
    monitoring_interval: Mapped[int] = mapped_column(Integer, default=300, nullable=False)  # seconds
    timeout: Mapped[int] = mapped_column(Integer, default=10, nullable=False)  # seconds
    expected_status_code: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
    keyword: Mapped[str | None] = mapped_column(String(200), nullable=True)
    region: Mapped[str] = mapped_column(String(60), default="Frankfurt", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Last known state, denormalised for fast dashboard reads.
    # online | offline | degraded | paused | pending
    last_status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    next_check_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    consecutive_failures: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    consecutive_successes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user: Mapped[User] = relationship(back_populates="monitors")
    results: Mapped[list["MonitoringResult"]] = relationship(back_populates="monitor", cascade="all, delete-orphan")
    incidents: Mapped[list["Incident"]] = relationship(back_populates="monitor", cascade="all, delete-orphan")
    ssl_records: Mapped[list["SSLRecord"]] = relationship(back_populates="monitor", cascade="all, delete-orphan")


class MonitoringResult(Base):
    __tablename__ = "monitoring_results"
    __table_args__ = (Index("ix_results_monitor_checked", "monitor_id", "checked_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    monitor_id: Mapped[str] = mapped_column(ForeignKey("monitors.id", ondelete="CASCADE"), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False)  # up | down | degraded
    response_time: Mapped[float | None] = mapped_column(Float, nullable=True)  # milliseconds
    status_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False, index=True)

    monitor: Mapped[Monitor] = relationship(back_populates="results")


class Incident(TimestampMixin, Base):
    __tablename__ = "incidents"
    __table_args__ = (Index("ix_incidents_monitor_status", "monitor_id", "status"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    monitor_id: Mapped[str] = mapped_column(ForeignKey("monitors.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # downtime | slow_response | ssl_expiry
    incident_type: Mapped[str] = mapped_column(String(30), default="downtime", nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="critical", nullable=False)
    # investigating | identified | monitoring | resolved
    status: Mapped[str] = mapped_column(String(20), default="investigating", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    monitor: Mapped[Monitor] = relationship(back_populates="incidents")
    events: Mapped[list["IncidentEvent"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan", order_by="IncidentEvent.created_at"
    )


class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    incident: Mapped[Incident] = relationship(back_populates="events")


class SSLRecord(Base):
    __tablename__ = "ssl_records"
    __table_args__ = (Index("ix_ssl_monitor_checked", "monitor_id", "checked_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    monitor_id: Mapped[str] = mapped_column(ForeignKey("monitors.id", ondelete="CASCADE"), index=True, nullable=False)
    issuer: Mapped[str | None] = mapped_column(String(255), nullable=True)
    valid_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_valid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Comma-separated warning thresholds already notified, e.g. "30,14"
    warned_thresholds: Mapped[str] = mapped_column(String(50), default="", nullable=False)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    monitor: Mapped[Monitor] = relationship(back_populates="ssl_records")


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user_read", "user_id", "is_read"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    # downtime | recovery | ssl_expiry | slow_response | incident
    notification_type: Mapped[str] = mapped_column(String(30), nullable=False)
    monitor_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    user: Mapped[User] = relationship(back_populates="notifications")


class NotificationSettings(TimestampMixin, Base):
    __tablename__ = "notification_settings"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    email_notifications: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    incident_alerts: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    recovery_alerts: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    ssl_expiry_alerts: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    slow_response_alerts: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    weekly_report: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped[User] = relationship(back_populates="notification_settings")


class StatusPage(TimestampMixin, Base):
    __tablename__ = "status_pages"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped[User] = relationship(back_populates="status_pages")
    monitors: Mapped[list["StatusPageMonitor"]] = relationship(
        back_populates="status_page", cascade="all, delete-orphan"
    )


class StatusPageMonitor(Base):
    __tablename__ = "status_page_monitors"
    __table_args__ = (UniqueConstraint("status_page_id", "monitor_id", name="uq_status_page_monitor"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    status_page_id: Mapped[str] = mapped_column(
        ForeignKey("status_pages.id", ondelete="CASCADE"), index=True, nullable=False
    )
    monitor_id: Mapped[str] = mapped_column(ForeignKey("monitors.id", ondelete="CASCADE"), index=True, nullable=False)

    status_page: Mapped[StatusPage] = relationship(back_populates="monitors")
    monitor: Mapped[Monitor] = relationship()
