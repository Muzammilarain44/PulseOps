"""Convert ORM rows to frontend-shaped response dicts."""
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Incident, Monitor, MonitoringResult, SSLRecord
from app.services import analytics


def monitor_out(db: Session, monitor: Monitor) -> dict:
    latest = db.scalar(
        select(MonitoringResult).where(MonitoringResult.monitor_id == monitor.id)
        .order_by(MonitoringResult.checked_at.desc()))
    recent = list(db.scalars(
        select(MonitoringResult).where(MonitoringResult.monitor_id == monitor.id)
        .order_by(MonitoringResult.checked_at.desc()).limit(16)))
    stats = analytics.monitor_stats(db, monitor, "30d")
    ssl = db.scalar(
        select(SSLRecord).where(SSLRecord.monitor_id == monitor.id)
        .order_by(SSLRecord.checked_at.desc()))
    ssl_days = None
    if ssl and ssl.expires_at:
        expires = ssl.expires_at if ssl.expires_at.tzinfo else ssl.expires_at.replace(tzinfo=timezone.utc)
        ssl_days = (expires - datetime.now(timezone.utc)).days
    return {
        "id": monitor.id,
        "name": monitor.name,
        "url": monitor.url,
        "type": monitor.monitor_type.upper() if monitor.monitor_type in ("https", "http", "api") else monitor.monitor_type.capitalize(),
        "status": "paused" if not monitor.is_active else monitor.last_status,
        "response_time": latest.response_time if latest else None,
        "uptime_30d": stats["uptime_percent"],
        "last_checked": monitor.last_checked_at,
        "interval_seconds": monitor.monitoring_interval,
        "region": monitor.region,
        "ssl_days_left": ssl_days,
        "checks_today": analytics.checks_today(db, monitor.id),
        "spark": [r.response_time for r in reversed(recent) if r.response_time is not None],
        "timeout": monitor.timeout,
        "expected_status_code": monitor.expected_status_code,
        "keyword": monitor.keyword,
        "is_active": monitor.is_active,
        "created_at": monitor.created_at,
        "updated_at": monitor.updated_at,
    }


def incident_out(db: Session, incident: Incident, with_timeline: bool = True) -> dict:
    monitor = db.get(Monitor, incident.monitor_id)
    end = incident.resolved_at or datetime.now(timezone.utc)
    started = incident.started_at if incident.started_at.tzinfo else incident.started_at.replace(tzinfo=timezone.utc)
    end = end if end.tzinfo else end.replace(tzinfo=timezone.utc)
    return {
        "id": incident.id,
        "title": incident.title,
        "description": incident.description,
        "incident_type": incident.incident_type,
        "severity": incident.severity,
        "status": incident.status,
        "monitor_id": incident.monitor_id,
        "monitor_name": monitor.name if monitor else "Deleted monitor",
        "started_at": incident.started_at,
        "resolved_at": incident.resolved_at,
        "acknowledged_at": incident.acknowledged_at,
        "duration_seconds": max(0, int((end - started).total_seconds())),
        "timeline": [
            {"title": e.title, "detail": e.detail, "created_at": e.created_at}
            for e in incident.events
        ] if with_timeline else [],
    }
