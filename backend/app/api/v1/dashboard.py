"""Dashboard + analytics APIs, shaped for the existing frontend charts."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import incident_out, monitor_out
from app.core.database import get_db
from app.models import Incident, MonitoringResult, User
from app.services import analytics

router = APIRouter(tags=["Dashboard & Analytics"])
RangeQuery = Query(default="30d", pattern="^(24h|7d|30d|90d)$")


def _overview(db: Session, user: User, range_key: str) -> dict:
    monitors = analytics.user_monitors(db, user.id)
    ids = [m.id for m in monitors]
    start, end = analytics.range_window(range_key)
    results = analytics._results(db, ids, start, end)
    summary = analytics.summarise(results)
    active_incidents = list(db.scalars(
        select(Incident).join(Incident.monitor)
        .where(Incident.status != "resolved")
        .order_by(Incident.started_at.desc()))) if ids else []
    active_incidents = [i for i in active_incidents if i.monitor_id in ids]
    recent = list(db.scalars(
        select(MonitoringResult).where(MonitoringResult.monitor_id.in_(ids))
        .order_by(MonitoringResult.checked_at.desc()).limit(10))) if ids else []
    names = {m.id: m.name for m in monitors}
    return {
        "totalMonitors": len(monitors),
        "onlineMonitors": sum(1 for m in monitors if m.is_active and m.last_status == "online"),
        "offlineMonitors": sum(1 for m in monitors if m.is_active and m.last_status == "offline"),
        "degradedMonitors": sum(1 for m in monitors if m.is_active and m.last_status == "degraded"),
        "pausedMonitors": sum(1 for m in monitors if not m.is_active),
        "activeIncidents": len(active_incidents),
        "overallUptime": summary["uptime_percent"],
        "downtimePercent": summary["downtime_percent"],
        "avgResponseTime": summary["avg_response_time"],
        "totalChecks": summary["total_checks"],
        "range": range_key,
        "recentActivity": [
            {"monitorId": r.monitor_id, "monitorName": names.get(r.monitor_id),
             "status": r.status, "responseTime": r.response_time,
             "statusCode": r.status_code, "checkedAt": r.checked_at}
            for r in recent
        ],
    }


@router.get("/dashboard/overview", summary="Dashboard headline numbers")
def dashboard_overview(range: str = RangeQuery, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    return _overview(db, user, range)


@router.get("/dashboard/charts", summary="All four dashboard chart series in one call")
def dashboard_charts(range: str = RangeQuery, user: User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    return {"range": range, "series": analytics.series(db, ids, range)}


@router.get("/dashboard/monitors", summary="Monitor status table")
def dashboard_monitors(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [monitor_out(db, m) for m in analytics.user_monitors(db, user.id)]


@router.get("/dashboard/recent-incidents", summary="Most recent incidents")
def dashboard_recent_incidents(limit: int = Query(default=5, ge=1, le=50),
                               user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    if not ids:
        return []
    rows = db.scalars(select(Incident).where(Incident.monitor_id.in_(ids))
                      .order_by(Incident.started_at.desc()).limit(limit))
    return [incident_out(db, i, with_timeline=False) for i in rows]


@router.get("/dashboard/performance", summary="Performance summary strip")
def dashboard_performance(range: str = RangeQuery, user: User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    start, end = analytics.range_window(range)
    summary = analytics.summarise(analytics._results(db, ids, start, end))
    resolved = list(db.scalars(select(Incident).where(
        Incident.monitor_id.in_(ids), Incident.status == "resolved",
        Incident.resolved_at.is_not(None)))) if ids else []
    mttr = None
    if resolved:
        durations = []
        for inc in resolved:
            s = inc.started_at if inc.started_at.tzinfo else inc.started_at.replace(tzinfo=timezone.utc)
            r = inc.resolved_at if inc.resolved_at.tzinfo else inc.resolved_at.replace(tzinfo=timezone.utc)
            durations.append((r - s).total_seconds())
        mttr = round(sum(durations) / len(durations))
    return {
        "range": range,
        "uptime": summary["uptime_percent"],
        "downtime": summary["downtime_percent"],
        "avgResponseTime": summary["avg_response_time"],
        "p95ResponseTime": summary["p95_response_time"],
        "totalChecks": summary["total_checks"],
        "mttrSeconds": mttr,
    }


# ---------- Analytics ----------
@router.get("/analytics/overview", summary="Analytics headline numbers")
def analytics_overview(range: str = RangeQuery, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    return _overview(db, user, range)


@router.get("/analytics/uptime", summary="Uptime chart series")
def analytics_uptime(range: str = RangeQuery, user: User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    return {"range": range, "series": [
        {"label": p["label"], "uptime": p["uptime"], "checks": p["checks"]}
        for p in analytics.series(db, ids, range)]}


@router.get("/analytics/response-time", summary="Response-time chart series")
def analytics_response(range: str = RangeQuery, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    return {"range": range, "series": [
        {"label": p["label"], "response": p["response"], "p95": p["p95"]}
        for p in analytics.series(db, ids, range)]}


@router.get("/analytics/downtime", summary="Downtime chart series")
def analytics_downtime(range: str = RangeQuery, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    return {"range": range, "series": [
        {"label": p["label"], "downtimeMin": p["downtimeMin"], "checks": p["checks"]}
        for p in analytics.series(db, ids, range)]}


@router.get("/analytics/history", summary="Raw check history across monitors (paginated)")
def analytics_history(limit: int = Query(default=100, ge=1, le=1000),
                      offset: int = Query(default=0, ge=0),
                      user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    if not ids:
        return []
    names = {m.id: m.name for m in analytics.user_monitors(db, user.id)}
    rows = db.scalars(select(MonitoringResult)
                      .where(MonitoringResult.monitor_id.in_(ids))
                      .order_by(MonitoringResult.checked_at.desc())
                      .limit(limit).offset(offset))
    return [{"id": r.id, "monitorId": r.monitor_id, "monitorName": names.get(r.monitor_id),
             "status": r.status, "responseTime": r.response_time,
             "statusCode": r.status_code, "errorMessage": r.error_message,
             "checkedAt": r.checked_at} for r in rows]


@router.get("/analytics/by-monitor", summary="Performance table ranked by uptime")
def analytics_by_monitor(range: str = RangeQuery, user: User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    rows = []
    for m in analytics.user_monitors(db, user.id):
        s = analytics.monitor_stats(db, m, range)
        rows.append({"monitorId": m.id, "name": m.name, "url": m.url,
                     "uptime": s["uptime_percent"], "avgResponseTime": s["avg_response_time"],
                     "totalChecks": s["total_checks"]})
    rows.sort(key=lambda r: (r["uptime"] is not None, r["uptime"] or 0), reverse=True)
    return rows
