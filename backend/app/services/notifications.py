"""In-app notifications + optional SMTP email (only when configured)."""
import logging
import smtplib
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Notification, NotificationSettings, User

logger = logging.getLogger("pulseops.notifications")


def get_or_create_settings(db: Session, user_id: str) -> NotificationSettings:
    row = db.scalar(select(NotificationSettings).where(NotificationSettings.user_id == user_id))
    if row is None:
        row = NotificationSettings(user_id=user_id)
        db.add(row)
        db.flush()
    return row


def _allowed(prefs: NotificationSettings, notification_type: str) -> bool:
    return {
        "downtime": prefs.incident_alerts,
        "incident": prefs.incident_alerts,
        "recovery": prefs.recovery_alerts,
        "ssl_expiry": prefs.ssl_expiry_alerts,
        "slow_response": prefs.slow_response_alerts,
    }.get(notification_type, True)


def notify(db: Session, user: User, *, title: str, message: str,
           notification_type: str, monitor_id: str | None = None) -> Notification | None:
    """Create an in-app notification (respecting user preferences) and send
    an email too when SMTP is configured and the user opted in."""
    prefs = get_or_create_settings(db, user.id)
    if not _allowed(prefs, notification_type):
        return None
    note = Notification(
        user_id=user.id, title=title, message=message,
        notification_type=notification_type, monitor_id=monitor_id,
    )
    db.add(note)
    db.flush()
    if prefs.email_notifications and settings.email_configured:
        _send_email(user.email, title, message)
    return note


def _send_email(to: str, subject: str, body: str) -> None:
    try:
        msg = EmailMessage()
        msg["From"] = settings.smtp_from
        msg["To"] = to
        msg["Subject"] = f"[PulseOps] {subject}"
        msg.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(msg)
    except Exception:  # email must never break monitoring
        logger.exception("Failed to send notification email")
