from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import SavedLocation, User, UserPreference
from app.schemas.auth import (
    SavedLocationCreate,
    SavedLocationOut,
    UserPreferenceSchema,
)


router = APIRouter(prefix="/users", tags=["User Preferences & Profile"])


@router.get("/preferences", response_model=UserPreferenceSchema)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = (
        db.query(UserPreference)
        .filter(UserPreference.user_id == current_user.id)
        .first()
    )
    if not prefs:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return UserPreferenceSchema.model_validate(prefs)


@router.put("/preferences", response_model=UserPreferenceSchema)
def update_preferences(
    payload: UserPreferenceSchema,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = (
        db.query(UserPreference)
        .filter(UserPreference.user_id == current_user.id)
        .first()
    )
    if not prefs:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)

    for field, value in payload.model_dump().items():
        setattr(prefs, field, value)

    db.commit()
    db.refresh(prefs)
    return UserPreferenceSchema.model_validate(prefs)


@router.get("/saved-locations", response_model=list[SavedLocationOut])
def list_saved_locations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SavedLocation)
        .filter(SavedLocation.user_id == current_user.id)
        .order_by(SavedLocation.created_at.desc())
        .all()
    )
    return [SavedLocationOut.model_validate(r) for r in rows]


@router.post(
    "/saved-locations",
    response_model=SavedLocationOut,
    status_code=status.HTTP_201_CREATED,
)
def add_saved_location(
    payload: SavedLocationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loc = SavedLocation(
        user_id=current_user.id,
        label=payload.label.strip(),
        address=payload.address.strip() if payload.address else None,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return SavedLocationOut.model_validate(loc)


@router.delete("/saved-locations/{location_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_location(
    location_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loc = (
        db.query(SavedLocation)
        .filter(
            SavedLocation.id == location_id,
            SavedLocation.user_id == current_user.id,
        )
        .first()
    )
    if not loc:
        raise HTTPException(status_code=404, detail="Saved location not found.")
    db.delete(loc)
    db.commit()


@router.delete("/me")
def delete_account_and_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return {"message": "Your account and personal preferences have been permanently deleted."}
