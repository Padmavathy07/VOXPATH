from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.vision_route import RouteCompareRequest, RouteCompareResponse
from app.services.routing.service import compare_accessible_routes


router = APIRouter(prefix="/routes", tags=["Accessibility Routing"])


@router.post("/compare", response_model=RouteCompareResponse)
async def compare_routes(
    payload: RouteCompareRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    result = await compare_accessible_routes(
        db=db,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        dest_lat=payload.dest_lat,
        dest_lng=payload.dest_lng,
        avoid_categories=payload.avoid_categories,
        prefer_ramps=payload.prefer_ramps,
        include_sample=payload.include_sample,
        user_id=current_user.id if current_user else None,
    )
    return RouteCompareResponse(**result)
