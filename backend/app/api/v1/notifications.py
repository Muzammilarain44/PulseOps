"""Notifications + notification settings."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import Notification, User
from app.schemas.schemas import (
    NotificationOut, NotificationSettingsOut, NotificationSettingsUpdate,
)
from app.services.notifications import get_or_create_settings

router = APIRouter(tags=["Notifications"])


@router.get("/notifications", response_model=list[NotificationOut], summary="My notifications")
def list_notifications(unread_only: bool = False,
                       limit: int = Query(default=50, ge=1, le=200),
                       offset: int = Query(default=0, ge=0),
                       user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        query = query.where(Notification.is_read.is_(False))
    return list(db.scalars(query.order_by(Notification.created_at.desc()).limit(limit).offset(offset)))


@router.patch("/notifications/{notification_id}/read", response_model=NotificationOut,
              summary="Mark one notification as read")
def mark_read(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = db.scalar(select(Notification).where(
        Notification.id == notification_id, Notification.user_id == user.id))
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    note.is_read = True
    db.commit()
    db.refresh(note)
    return note


@router.post("/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT,
             summary="Mark all notifications as read")
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(update(Notification)
               .where(Notification.user_id == user.id, Notification.is_read.is_(False))
               .values(is_read=True))
    db.commit()


@router.get("/settings/notifications", response_model=NotificationSettingsOut,
            summary="Notification preferences")
def get_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prefs = get_or_create_settings(db, user.id)
    db.commit()
    return prefs


@router.put("/settings/notifications", response_model=NotificationSettingsOut,
            summary="Update notification preferences")
def update_settings(payload: NotificationSettingsUpdate,
                    user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prefs = get_or_create_settings(db, user.id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(prefs, key, value)
    db.commit()
    db.refresh(prefs)
    return prefs
