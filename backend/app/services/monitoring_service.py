"""Persist check results, drive incident lifecycle and SSL warnings."""
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Incident, IncidentEvent, Monitor, MonitoringResult, SSLRecord, User
from app.monitoring.checker import CheckOutcome, run_check
from app.monitoring.ssl_check import WARNING_THRESHOLDS_DAYS, fetch_certificate
from app.services.notifications import notify

logger = logging.getLogger("pulseops.monitoring")

STATUS_MAP = {"up": "online", "down": "offline", "degraded": "degraded"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _open_incident(db: Session, monitor_id: str) -> Incident | None:
    return db.scalar(
        select(Incident)
        .where(Incident.monitor_id == monitor_id, Incident.status != "resolved")
        .order_by(Incident.started_at.desc())
    )


def _add_event(db: Session, incident: Incident, title: str, detail: str | None = None) -> None:
    db.add(IncidentEvent(incident_id=incident.id, title=title, detail=detail))


def record_result(db: Session, monitor: Monitor, outcome: CheckOutcome) -> MonitoringResult:
    """Save a check result and apply failure/recovery thresholds."""
    now = _now()
    result = MonitoringResult(
        monitor_id=monitor.id,
        status=outcome.status,
        response_time=outcome.response_time_ms,
        status_code=outcome.status_code,
        error_message=outcome.error_message,
        checked_at=now,
    )
    db.add(result)

    monitor.last_status = STATUS_MAP[outcome.status]
    monitor.last_checked_at = now
    monitor.next_check_at = now + timedelta(seconds=monitor.monitoring_interval)

    user = db.get(User, monitor.user_id)
    incident = _open_incident(db, monitor.id)

    if outcome.status == "down":
        monitor.consecutive_failures += 1
        monitor.consecutive_successes = 0
        if incident is None and monitor.consecutive_failures >= settings.failure_threshold:
            incident = Incident(
                monitor_id=monitor.id,
                title=f"{monitor.name} is down",
                description=outcome.error_message or "Monitoring checks are failing.",
                incident_type="downtime",
                severity="critical",
                status="investigating",
                started_at=now,
            )
            db.add(incident)
            db.flush()
            _add_event(db, incident, "Downtime detected",
                       f"{monitor.consecutive_failures} consecutive checks failed. "
                       f"{outcome.error_message or ''}".strip())
            if user:
                notify(db, user, title=f"{monitor.name} is down",
                       message=outcome.error_message or "Monitoring checks are failing.",
                       notification_type="downtime", monitor_id=monitor.id)
        elif incident is not None:
            _add_event(db, incident, "Still down",
                       f"{monitor.consecutive_failures} consecutive failed checks.")
    else:
        was_down = monitor.consecutive_failures > 0
        monitor.consecutive_successes += 1
        monitor.consecutive_failures = 0
        if incident is not None and monitor.consecutive_successes >= settings.recovery_threshold:
            incident.status = "resolved"
            incident.resolved_at = now
            _add_event(db, incident, "Recovered",
                       f"Monitor responded successfully"
                       + (f" in {outcome.response_time_ms:.0f} ms." if outcome.response_time_ms else "."))
            if user:
                notify(db, user, title=f"{monitor.name} recovered",
                       message="The monitor is responding normally again.",
                       notification_type="recovery", monitor_id=monitor.id)
        elif outcome.status == "degraded" and not was_down and user:
            notify(db, user, title=f"{monitor.name} is slow",
                   message=f"Response time {outcome.response_time_ms:.0f} ms "
                           f"(threshold {settings.slow_response_ms} ms).",
                   notification_type="slow_response", monitor_id=monitor.id)

    db.commit()
    db.refresh(result)
    return result


def check_monitor(db: Session, monitor: Monitor, transport=None) -> MonitoringResult:
    outcome = run_check(monitor, transport=transport)
    result = record_result(db, monitor, outcome)
    maybe_check_ssl(db, monitor)
    return result


def maybe_check_ssl(db: Session, monitor: Monitor, force: bool = False) -> SSLRecord | None:
    """Refresh the SSL record at most every 12 hours; warn at 30/14/7 days."""
    if not monitor.url.lower().startswith("https://"):
        return None
    latest = db.scalar(
        select(SSLRecord).where(SSLRecord.monitor_id == monitor.id)
        .order_by(SSLRecord.checked_at.desc())
    )
    if latest and not force:
        checked = latest.checked_at
        if checked.tzinfo is None:
            checked = checked.replace(tzinfo=timezone.utc)
        if _now() - checked < timedelta(hours=12):
            return latest

    info = fetch_certificate(monitor.url, timeout=min(monitor.timeout, 5))
    warned = set(latest.warned_thresholds.split(",")) if latest and latest.warned_thresholds else set()
    # A renewed certificate (different expiry) resets the warning history.
    if latest and info.expires_at and latest.expires_at:
        old = latest.expires_at if latest.expires_at.tzinfo else latest.expires_at.replace(tzinfo=timezone.utc)
        if abs((info.expires_at - old).days) > 1:
            warned = set()

    record = SSLRecord(
        monitor_id=monitor.id, issuer=info.issuer, valid_from=info.valid_from,
        expires_at=info.expires_at, is_valid=info.is_valid,
        warned_thresholds=",".join(sorted(warned)), checked_at=_now(),
    )
    db.add(record)
    db.flush()

    days_left = info.days_left
    if days_left is not None:
        user = db.get(User, monitor.user_id)
        for threshold in WARNING_THRESHOLDS_DAYS:
            if days_left <= threshold and str(threshold) not in warned:
                warned.add(str(threshold))
                record.warned_thresholds = ",".join(sorted(warned, key=int))
                if user:
                    if days_left < 0:
                        title, msg = f"SSL certificate expired for {monitor.name}", \
                            "The TLS certificate has expired. Renew it immediately."
                    else:
                        title = f"SSL certificate expires in {days_left} days"
                        msg = f"The certificate for {monitor.name} expires in {days_left} days."
                    notify(db, user, title=title, message=msg,
                           notification_type="ssl_expiry", monitor_id=monitor.id)
                break  # one warning per check, at the tightest new threshold
    db.commit()
    return record
