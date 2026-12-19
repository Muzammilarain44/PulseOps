"""Uptime/downtime/response-time calculations from real stored results.

Uptime % = successful checks / total checks x 100. A period with no checks
returns None (never a fabricated 100%).
"""
import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Monitor, MonitoringResult

RANGES = {"24h": timedelta(hours=24), "7d": timedelta(days=7),
          "30d": timedelta(days=30), "90d": timedelta(days=90)}


def range_window(range_key: str, start: datetime | None = None,
                 end: datetime | None = None) -> tuple[datetime, datetime]:
    end = end or datetime.now(timezone.utc)
    if start:
        return start, end
    return end - RANGES.get(range_key, RANGES["30d"]), end


def _results(db: Session, monitor_ids: list[str], start: datetime, end: datetime) -> list[MonitoringResult]:
    if not monitor_ids:
        return []
    return list(db.scalars(
        select(MonitoringResult)
        .where(MonitoringResult.monitor_id.in_(monitor_ids),
               MonitoringResult.checked_at >= start,
               MonitoringResult.checked_at <= end)
        .order_by(MonitoringResult.checked_at)
    ))


def summarise(results: list[MonitoringResult]) -> dict:
    total = len(results)
    successful = sum(1 for r in results if r.status in ("up", "degraded"))
    failed = total - successful
    times = sorted(r.response_time for r in results if r.response_time is not None)
    return {
        "total_checks": total,
        "successful_checks": successful,
        "failed_checks": failed,
        "uptime_percent": round(successful / total * 100, 2) if total else None,
        "downtime_percent": round(failed / total * 100, 2) if total else None,
        "avg_response_time": round(sum(times) / len(times), 1) if times else None,
        "min_response_time": round(times[0], 1) if times else None,
        "max_response_time": round(times[-1], 1) if times else None,
        "p95_response_time": round(times[min(len(times) - 1, math.ceil(0.95 * len(times)) - 1)], 1) if times else None,
    }


def monitor_stats(db: Session, monitor: Monitor, range_key: str,
                  start: datetime | None = None, end: datetime | None = None) -> dict:
    win_start, win_end = range_window(range_key, start, end)
    stats = summarise(_results(db, [monitor.id], win_start, win_end))
    return {"monitor_id": monitor.id, "range": range_key, **stats}


def _bucket_count(range_key: str) -> int:
    return {"24h": 24, "7d": 28, "30d": 30, "90d": 45}.get(range_key, 30)


def series(db: Session, monitor_ids: list[str], range_key: str) -> list[dict]:
    """Chart-ready buckets matching the frontend SeriesPoint shape."""
    start, end = range_window(range_key)
    buckets = _bucket_count(range_key)
    width = (end - start) / buckets
    results = _results(db, monitor_ids, start, end)

    grouped: list[list[MonitoringResult]] = [[] for _ in range(buckets)]
    for r in results:
        checked = r.checked_at if r.checked_at.tzinfo else r.checked_at.replace(tzinfo=timezone.utc)
        idx = int((checked - start) / width) if width else 0
        grouped[max(0, min(buckets - 1, idx))].append(r)

    points = []
    for i, bucket in enumerate(grouped):
        bucket_start = start + width * i
        label = bucket_start.strftime("%H:00") if range_key == "24h" else bucket_start.strftime("%b %d")
        s = summarise(bucket)
        points.append({
            "label": label,
            "uptime": s["uptime_percent"],
            "availability": s["uptime_percent"],
            "response": s["avg_response_time"],
            "p95": s["p95_response_time"],
            "downtimeMin": s["failed_checks"],  # failed checks in bucket
            "checks": s["total_checks"],
        })
    return points


def user_monitors(db: Session, user_id: str) -> list[Monitor]:
    return list(db.scalars(select(Monitor).where(Monitor.user_id == user_id).order_by(Monitor.created_at)))


def checks_today(db: Session, monitor_id: str) -> int:
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return len(_results(db, [monitor_id], start, datetime.now(timezone.utc)))
