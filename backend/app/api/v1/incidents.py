"""Incident history and management."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import incident_out
from app.core.database import get_db
from app.models import Incident, IncidentEvent, User
from app.schemas.schemas import IncidentOut, IncidentUpdate
from app.services import analytics

router = APIRouter(prefix="/incidents", tags=["Incidents"])


def _own_incident(db: Session, user: User, incident_id: str) -> Incident:
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    incident = db.scalar(select(Incident).where(
        Incident.id == incident_id, Incident.monitor_id.in_(ids))) if ids else None
    if incident is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")
    return incident


@router.get("", response_model=list[IncidentOut], summary="Incident history")
def list_incidents(status_filter: str | None = Query(default=None, alias="status"),
                   limit: int = Query(default=50, ge=1, le=200),
                   offset: int = Query(default=0, ge=0),
                   user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ids = [m.id for m in analytics.user_monitors(db, user.id)]
    if not ids:
        return []
    query = select(Incident).where(Incident.monitor_id.in_(ids))
    if status_filter == "active":
        query = query.where(Incident.status != "resolved")
    elif status_filter:
        query = query.where(Incident.status == status_filter)
    rows = db.scalars(query.order_by(Incident.started_at.desc()).limit(limit).offset(offset))
    return [incident_out(db, i) for i in rows]


@router.get("/{incident_id}", response_model=IncidentOut, summary="Incident detail + timeline")
def get_incident(incident_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return incident_out(db, _own_incident(db, user, incident_id))


@router.patch("/{incident_id}", response_model=IncidentOut, summary="Update status/description")
def update_incident(incident_id: str, payload: IncidentUpdate,
                    user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    incident = _own_incident(db, user, incident_id)
    if payload.description is not None:
        incident.description = payload.description
    if payload.status and payload.status != incident.status:
        incident.status = payload.status
        if payload.status == "resolved":
            incident.resolved_at = datetime.now(timezone.utc)
            db.add(IncidentEvent(incident_id=incident.id, title="Resolved manually",
                                 detail="Marked resolved by the account owner."))
        else:
            incident.resolved_at = None
            db.add(IncidentEvent(incident_id=incident.id,
                                 title=f"Status changed to {payload.status}", detail=None))
    db.commit()
    db.refresh(incident)
    return incident_out(db, incident)


@router.post("/{incident_id}/acknowledge", response_model=IncidentOut, summary="Acknowledge incident")
def acknowledge(incident_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    incident = _own_incident(db, user, incident_id)
    if incident.acknowledged_at is None:
        incident.acknowledged_at = datetime.now(timezone.utc)
        db.add(IncidentEvent(incident_id=incident.id, title="Acknowledged",
                             detail="Acknowledged by the account owner."))
        db.commit()
        db.refresh(incident)
    return incident_out(db, incident)
