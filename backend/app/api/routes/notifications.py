from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.database.session import get_db
from app.models.system import Notification
from app.models.user import User
from app.schemas.vision_route import NotificationOut


router = APIRouter(prefix="/notifications", tags=["Multimodal Notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(Notification)
    if current_user:
        query = query.filter(
            or_(Notification.user_id == current_user.id, Notification.user_id.is_(None))
        )
    else:
        query = query.filter(Notification.user_id.is_(None))
    rows = query.order_by(Notification.created_at.desc()).limit(50).all()
    return [NotificationOut.model_validate(n) for n in rows]


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if notif.user_id and (not current_user or notif.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to modify this notification.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationOut.model_validate(notif)
