"""Public status pages: owner management + unauthenticated public view.

The public view exposes only service names/URLs the owner chose to publish,
their status, uptime history and incidents — never account data.
"""
import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import incident_out
from app.core.database import get_db
from app.models import Incident, Monitor, MonitoringResult, StatusPage, StatusPageMonitor, User
from app.schemas.schemas import (
    PublicStatusOut, StatusPageCreate, StatusPageOut, StatusPageUpdate,
)
from app.services import analytics

router = APIRouter(tags=["Status Pages"])


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60]
    return slug or "status"


def _unique_slug(db: Session, base: str) -> str:
    slug, n = base, 2
    while db.scalar(select(StatusPage).where(StatusPage.slug == slug)):
        slug = f"{base}-{n}"
        n += 1
        if n > 50:
            slug = f"{base}-{secrets.token_hex(3)}"
            break
    return slug


def _page_out(db: Session, page: StatusPage) -> dict:
    return {
        "id": page.id, "title": page.title, "slug": page.slug,
        "description": page.description, "is_public": page.is_public,
        "monitor_ids": [link.monitor_id for link in page.monitors],
        "created_at": page.created_at,
    }


def _set_monitors(db: Session, user: User, page: StatusPage, monitor_ids: list[str]) -> None:
    owned = {m.id for m in analytics.user_monitors(db, user.id)}
    invalid = [mid for mid in monitor_ids if mid not in owned]
    if invalid:
        raise HTTPException(status_code=422, detail="One or more monitors do not belong to you.")
    page.monitors.clear()
    db.flush()
    for mid in dict.fromkeys(monitor_ids):
        db.add(StatusPageMonitor(status_page_id=page.id, monitor_id=mid))


def _own_page(db: Session, user: User, page_id: str) -> StatusPage:
    page = db.scalar(select(StatusPage).where(StatusPage.id == page_id, StatusPage.user_id == user.id))
    if page is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Status page not found.")
    return page


@router.get("/status-pages", response_model=list[StatusPageOut], summary="My status pages")
def list_pages(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pages = db.scalars(select(StatusPage).where(StatusPage.user_id == user.id)
                       .order_by(StatusPage.created_at))
    return [_page_out(db, p) for p in pages]


@router.post("/status-pages", response_model=StatusPageOut, status_code=status.HTTP_201_CREATED,
             summary="Create a status page")
def create_page(payload: StatusPageCreate, user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    page = StatusPage(
        user_id=user.id, title=payload.title.strip(),
        slug=_unique_slug(db, _slugify(payload.slug or payload.title)),
        description=payload.description, is_public=payload.is_public,
    )
    db.add(page)
    db.flush()
    _set_monitors(db, user, page, payload.monitor_ids)
    db.commit()
    db.refresh(page)
    return _page_out(db, page)


@router.put("/status-pages/{page_id}", response_model=StatusPageOut, summary="Update a status page")
def update_page(page_id: str, payload: StatusPageUpdate,
                user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    page = _own_page(db, user, page_id)
    if payload.title:
        page.title = payload.title.strip()
    if payload.description is not None:
        page.description = payload.description
    if payload.is_public is not None:
        page.is_public = payload.is_public
    if payload.monitor_ids is not None:
        _set_monitors(db, user, page, payload.monitor_ids)
    db.commit()
    db.refresh(page)
    return _page_out(db, page)


@router.delete("/status-pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT,
               summary="Delete a status page")
def delete_page(page_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_own_page(db, user, page_id))
    db.commit()


def _history_90d(db: Session, monitor_id: str) -> list[int]:
    """One bar per day for 90 days: 0=up, 1=degraded/some failures, 2=down."""
    start = (datetime.now(timezone.utc) - timedelta(days=89)).replace(
        hour=0, minute=0, second=0, microsecond=0)
    results = analytics._results(db, [monitor_id], start, datetime.now(timezone.utc))
    bars = [0] * 90
    per_day: dict[int, list[str]] = {}
    for r in results:
        checked = r.checked_at if r.checked_at.tzinfo else r.checked_at.replace(tzinfo=timezone.utc)
        day = (checked - start).days
        if 0 <= day < 90:
            per_day.setdefault(day, []).append(r.status)
    for day, statuses in per_day.items():
        failed = statuses.count("down")
        if failed == len(statuses):
            bars[day] = 2
        elif failed or "degraded" in statuses:
            bars[day] = 1
    return bars


@router.get("/status/{slug}", response_model=PublicStatusOut,
            summary="Public status page (no authentication)")
def public_status(slug: str, db: Session = Depends(get_db)):
    page = db.scalar(select(StatusPage).where(StatusPage.slug == slug, StatusPage.is_public.is_(True)))
    if page is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Status page not found.")
    monitor_ids = [link.monitor_id for link in page.monitors]
    monitors = [db.get(Monitor, mid) for mid in monitor_ids]
    monitors = [m for m in monitors if m is not None]

    services = []
    for m in monitors:
        stats = analytics.monitor_stats(db, m, "30d")
        services.append({
            "name": m.name, "url": m.url,
            "status": "paused" if not m.is_active else m.last_status,
            "uptime_30d": stats["uptime_percent"],
            "history_90d": _history_90d(db, m.id),
        })

    incidents = list(db.scalars(
        select(Incident).where(Incident.monitor_id.in_(monitor_ids))
        .order_by(Incident.started_at.desc()).limit(10))) if monitor_ids else []
    active = [i for i in incidents if i.status != "resolved"]

    if not services:
        overall = "no_data"
    elif any(s["status"] == "offline" for s in services):
        overall = "partial_outage"
    elif any(s["status"] == "degraded" for s in services):
        overall = "degraded"
    else:
        overall = "operational"

    return {
        "title": page.title, "slug": page.slug, "description": page.description,
        "overall_status": overall, "services": services,
        "active_incidents": [incident_out(db, i, with_timeline=False) for i in active],
        "recent_incidents": [incident_out(db, i, with_timeline=False) for i in incidents[:5]],
        "updated_at": datetime.now(timezone.utc),
    }
