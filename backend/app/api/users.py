import uuid
from fastapi import APIRouter, Depends, UploadFile, File, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_

from app.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.user import UserPublic, UserPrivate, UpdateProfileRequest, UserSearchResult, ChangePasswordRequest
from app.services import user as user_service
from app.services.storage import upload_avatar
from app.models.user import User
from app.models.friendship import Friendship
from app.ws.manager import manager

router = APIRouter(prefix="/users", tags=["users"])


async def _broadcast_status(db: AsyncSession, user: User, status: str) -> None:
    result = await db.execute(
        select(Friendship).where(
            or_(
                Friendship.requester_id == user.id,
                Friendship.addressee_id == user.id,
            ),
            Friendship.status == "accepted",
        )
    )
    event = {"type": "presence.update", "payload": {"user_id": str(user.id), "status": status}}
    for f in result.scalars().all():
        friend_id = str(f.addressee_id if f.requester_id == user.id else f.requester_id)
        await manager.send_to_user(friend_id, event)


@router.get("/me", response_model=UserPrivate)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserPrivate)
async def update_me(
    body: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    updated = await user_service.update_user_profile(
        db=db,
        user=current_user,
        nickname=body.nickname,
        bio=body.bio,
        status=body.status,
    )
    if body.status is not None:
        await _broadcast_status(db, updated, body.status)
    return updated


@router.put("/me/avatar", response_model=UserPrivate)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        from fastapi import HTTPException
        raise HTTPException(400, "Only JPEG, PNG, WebP images are allowed")

    data = await file.read()
    if len(data) > 5 * 1024 * 1024:  # 5MB limit
        from fastapi import HTTPException
        raise HTTPException(400, "File too large (max 5MB)")

    avatar_url = upload_avatar(data, current_user.id, file.content_type)
    user = await user_service.update_avatar(db=db, user=current_user, avatar_url=avatar_url)
    return user


@router.post("/me/change-password", status_code=204)
async def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await user_service.change_password(
        db=db,
        user=current_user,
        current_password=body.current_password,
        new_password=body.new_password,
    )


@router.get("/search", response_model=UserSearchResult)
async def search_users(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    users, total = await user_service.search_users(db=db, query=q, limit=limit, offset=offset)
    return UserSearchResult(users=users, total=total)


@router.get("/{user_id}", response_model=UserPublic)
async def get_user(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await user_service.get_user_by_id(db=db, user_id=user_id)
