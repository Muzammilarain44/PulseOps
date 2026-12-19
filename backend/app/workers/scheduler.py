"""Background scheduler: checks due monitors on their own intervals.

A single APScheduler job ticks every `scheduler_tick_seconds`; each tick
loads active monitors whose next_check_at has passed and checks them.
For multi-instance deployments run the scheduler in exactly one process
(or move to Celery/Redis later — the service layer stays the same).
"""
import logging
from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models import Monitor
from app.services.monitoring_service import check_monitor

logger = logging.getLogger("pulseops.scheduler")
_scheduler: BackgroundScheduler | None = None


def run_due_checks() -> int:
    """Check every due monitor once. Returns how many were checked."""
    db = SessionLocal()
    checked = 0
    try:
        now = datetime.now(timezone.utc)
        due = list(db.scalars(
            select(Monitor).where(
                Monitor.is_active.is_(True),
                (Monitor.next_check_at.is_(None)) | (Monitor.next_check_at <= now),
            ).limit(200)))
        for monitor in due:
            try:
                check_monitor(db, monitor)
                checked += 1
            except Exception:
                logger.exception("Check failed for monitor %s", monitor.id)
                db.rollback()
        return checked
    finally:
        db.close()


def start_scheduler() -> None:
    global _scheduler
    if not settings.monitoring_enabled or _scheduler is not None:
        return
    _scheduler = BackgroundScheduler(timezone="UTC")
    _scheduler.add_job(
        run_due_checks, "interval", seconds=settings.scheduler_tick_seconds,
        id="pulseops-due-checks", max_instances=1, coalesce=True,
    )
    _scheduler.start()
    logger.info("Monitoring scheduler started (tick=%ss)", settings.scheduler_tick_seconds)


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
