"""Monitor management APIs. Users only ever see their own monitors."""
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import monitor_out
from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.models import Monitor, MonitoringResult, User
from app.monitoring.url_safety import UnsafeURLError, validate_url
from app.schemas.schemas import (
    ALLOWED_INTERVALS, HistoryPoint, MonitorCreate, MonitorOut, MonitorStats,
    MonitorUpdate,
)
from app.services import analytics
from app.services.monitoring_service import check_monitor

router = APIRouter(prefix="/monitors", tags=["Monitors"])


def _initial_check(monitor_id: str) -> None:
    """First check runs in the background so creation never blocks on the
    network (a slow target + SSL read could otherwise take ~20s). The
    monitor shows as 'pending' until the result lands."""
    db = SessionLocal()
    try:
        monitor = db.get(Monitor, monitor_id)
        if monitor is not None and monitor.is_active:
            check_monitor(db, monitor)
    except Exception:
        db.rollback()
    finally:
        db.close()


def _validate(payload_url: str, monitor_type: str, interval: int, keyword: str | None) -> None:
    if interval not in ALLOWED_INTERVALS:
        raise HTTPException(status_code=422,
                            detail=f"monitoring_interval must be one of {list(ALLOWED_INTERVALS)} seconds.")
    if monitor_type == "keyword" and not (keyword or "").strip():
        raise HTTPException(status_code=422, detail="Keyword monitors require a keyword.")
    try:
        validate_url(payload_url, allow_port_type=(monitor_type == "port"))
    except UnsafeURLError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None


def _own_monitor(db: Session, user: User, monitor_id: str) -> Monitor:
    monitor = db.scalar(select(Monitor).where(Monitor.id == monitor_id, Monitor.user_id == user.id))
    if monitor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monitor not found.")
    return monitor


@router.get("", response_model=list[MonitorOut], summary="List my monitors")
def list_monitors(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [monitor_out(db, m) for m in analytics.user_monitors(db, user.id)]


@router.post("", response_model=MonitorOut, status_code=status.HTTP_201_CREATED,
             summary="Create a monitor (first check runs immediately)")
def create_monitor(payload: MonitorCreate, background_tasks: BackgroundTasks,
                   user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    _validate(payload.url, payload.monitor_type, payload.monitoring_interval, payload.keyword)
    count = db.scalar(select(func.count()).select_from(Monitor).where(Monitor.user_id == user.id))
    if count >= settings.max_monitors_per_user:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail=f"Monitor limit reached ({settings.max_monitors_per_user}).")
    monitor = Monitor(
        user_id=user.id, name=payload.name.strip(), url=payload.url.strip(),
        monitor_type=payload.monitor_type, monitoring_interval=payload.monitoring_interval,
        timeout=payload.timeout, expected_status_code=payload.expected_status_code,
        keyword=payload.keyword, region=payload.region,
        next_check_at=datetime.now(timezone.utc),
    )
    db.add(monitor)
    db.commit()
    db.refresh(monitor)
    background_tasks.add_task(_initial_check, monitor.id)
    db.refresh(monitor)
    return monitor_out(db, monitor)


@router.get("/{monitor_id}", response_model=MonitorOut, summary="Get one monitor")
def get_monitor(monitor_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return monitor_out(db, _own_monitor(db, user, monitor_id))


@router.put("/{monitor_id}", response_model=MonitorOut, summary="Update a monitor")
def update_monitor(monitor_id: str, payload: MonitorUpdate,
                   user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    monitor = _own_monitor(db, user, monitor_id)
    data = payload.model_dump(exclude_unset=True)
    _validate(data.get("url", monitor.url), data.get("monitor_type", monitor.monitor_type),
              data.get("monitoring_interval", monitor.monitoring_interval),
              data.get("keyword", monitor.keyword))
    for key, value in data.items():
        setattr(monitor, key, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(monitor)
    return monitor_out(db, monitor)


@router.delete("/{monitor_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a monitor")
def delete_monitor(monitor_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_own_monitor(db, user, monitor_id))
    db.commit()


@router.post("/{monitor_id}/pause", response_model=MonitorOut, summary="Pause monitoring")
def pause_monitor(monitor_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    monitor = _own_monitor(db, user, monitor_id)
    monitor.is_active = False
    db.commit()
    db.refresh(monitor)
    return monitor_out(db, monitor)


@router.post("/{monitor_id}/resume", response_model=MonitorOut, summary="Resume monitoring")
def resume_monitor(monitor_id: str, background_tasks: BackgroundTasks,
                   user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    monitor = _own_monitor(db, user, monitor_id)
    monitor.is_active = True
    monitor.next_check_at = datetime.now(timezone.utc)
    db.commit()
    background_tasks.add_task(_initial_check, monitor.id)
    db.refresh(monitor)
    return monitor_out(db, monitor)


@router.post("/{monitor_id}/check", response_model=MonitorOut, summary="Run a check right now")
def check_now(monitor_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    monitor = _own_monitor(db, user, monitor_id)
    if not monitor.is_active:
        raise HTTPException(status_code=409, detail="Monitor is paused. Resume it before checking.")
    check_monitor(db, monitor)
    db.refresh(monitor)
    return monitor_out(db, monitor)


@router.get("/{monitor_id}/history", response_model=list[HistoryPoint],
            summary="Monitoring history (newest first, paginated)")
def history(monitor_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db),
            limit: int = Query(default=100, ge=1, le=1000), offset: int = Query(default=0, ge=0)):
    monitor = _own_monitor(db, user, monitor_id)
    return list(db.scalars(
        select(MonitoringResult).where(MonitoringResult.monitor_id == monitor.id)
        .order_by(MonitoringResult.checked_at.desc()).limit(limit).offset(offset)))


@router.get("/{monitor_id}/stats", response_model=MonitorStats, summary="Uptime/response statistics")
def stats(monitor_id: str, range: str = Query(default="30d", pattern="^(24h|7d|30d|90d)$"),
          user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    monitor = _own_monitor(db, user, monitor_id)
    return analytics.monitor_stats(db, monitor, range)
