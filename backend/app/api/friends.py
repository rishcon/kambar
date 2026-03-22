import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Literal

from app.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.friendship import Friendship
from app.schemas.user import UserPublic
from app.ws.manager import manager

router = APIRouter(prefix="/friends", tags=["friends"])


# ─── Schemas ────────────────────────────────────────────────────────────────

class FriendshipOut(BaseModel):
    id: uuid.UUID
    status: str
    friend: UserPublic

    model_config = {"from_attributes": True}


class SendRequestBody(BaseModel):
    user_id: uuid.UUID


# ─── Helpers ────────────────────────────────────────────────────────────────

def _user_to_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        username=user.username,
        nickname=user.nickname,
        avatar_url=user.avatar_url,
        bio=user.bio,
        status=_effective_status(user),
        created_at=user.created_at,
    )


def _effective_status(user: User) -> str:
    # Presence is stored directly on the user model.
    return user.status or "offline"


async def _get_friendship(
    db: AsyncSession, user_a: uuid.UUID, user_b: uuid.UUID
) -> Friendship | None:
    result = await db.execute(
        select(Friendship).where(
            or_(
                and_(Friendship.requester_id == user_a, Friendship.addressee_id == user_b),
                and_(Friendship.requester_id == user_b, Friendship.addressee_id == user_a),
            )
        )
    )
    return result.scalar_one_or_none()


# ─── Routes ─────────────────────────────────────────────────────────────────

@router.get("", response_model=list[FriendshipOut])
async def list_friends(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return all accepted friends."""
    result = await db.execute(
        select(Friendship)
        .options(
            selectinload(Friendship.requester),
            selectinload(Friendship.addressee),
        )
        .where(
            or_(
                Friendship.requester_id == current_user.id,
                Friendship.addressee_id == current_user.id,
            ),
            Friendship.status == "accepted",
        )
    )
    friendships = result.scalars().all()
    out = []
    for f in friendships:
        friend = f.addressee if f.requester_id == current_user.id else f.requester
        out.append(FriendshipOut(id=f.id, status=f.status, friend=_user_to_public(friend)))
    return out


@router.get("/requests", response_model=list[FriendshipOut])
async def list_requests(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return pending incoming friend requests."""
    result = await db.execute(
        select(Friendship)
        .options(selectinload(Friendship.requester))
        .where(
            Friendship.addressee_id == current_user.id,
            Friendship.status == "pending",
        )
    )
    friendships = result.scalars().all()
    out = []
    for f in friendships:
        out.append(FriendshipOut(id=f.id, status=f.status, friend=_user_to_public(f.requester)))
    return out


@router.get("/of/{user_id}", response_model=list[UserPublic])
async def list_user_friends(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return public list of accepted friends for any user (used for mutual friends)."""
    result = await db.execute(
        select(Friendship)
        .options(
            selectinload(Friendship.requester),
            selectinload(Friendship.addressee),
        )
        .where(
            or_(
                Friendship.requester_id == user_id,
                Friendship.addressee_id == user_id,
            ),
            Friendship.status == "accepted",
        )
    )
    friendships = result.scalars().all()
    friends = []
    for f in friendships:
        friend = f.addressee if f.requester_id == user_id else f.requester
        friends.append(_user_to_public(friend))
    return friends


@router.post("/request")
async def send_request(
    body: SendRequestBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a friend request."""
    if body.user_id == current_user.id:
        raise HTTPException(400, "Cannot add yourself")

    existing = await _get_friendship(db, current_user.id, body.user_id)
    if existing:
        raise HTTPException(409, f"Friendship already exists with status: {existing.status}")

    f = Friendship(requester_id=current_user.id, addressee_id=body.user_id, status="pending")
    db.add(f)
    await db.commit()
    await db.refresh(f)

    # Notify addressee in real-time
    await manager.send_to_user(str(body.user_id), {
        "type": "friend.request",
        "payload": {
            "friendship_id": str(f.id),
            "from_user": {
                "id": str(current_user.id),
                "username": current_user.username,
                "nickname": current_user.nickname,
                "avatar_url": current_user.avatar_url,
                "status": current_user.status,
            },
        },
    })
    return {"detail": "Request sent"}


@router.post("/{friendship_id}/accept")
async def accept_request(
    friendship_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Friendship).where(Friendship.id == friendship_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(404, "Not found")
    if f.addressee_id != current_user.id:
        raise HTTPException(403, "Not your request")
    if f.status != "pending":
        raise HTTPException(400, f"Cannot accept: status is {f.status}")
    f.status = "accepted"
    await db.commit()

    # Notify requester in real-time
    await manager.send_to_user(str(f.requester_id), {
        "type": "friend.accepted",
        "payload": {
            "friendship_id": str(f.id),
            "friend": {
                "id": str(current_user.id),
                "username": current_user.username,
                "nickname": current_user.nickname,
                "avatar_url": current_user.avatar_url,
                "status": current_user.status,
            },
        },
    })
    # Also notify the accepter themselves
    await manager.send_to_user(str(current_user.id), {
        "type": "friend.accepted",
        "payload": {"friendship_id": str(f.id)},
    })
    return {"detail": "Accepted"}


@router.post("/{friendship_id}/reject")
async def reject_request(
    friendship_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Friendship).where(Friendship.id == friendship_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(404, "Not found")
    if f.addressee_id != current_user.id:
        raise HTTPException(403, "Not your request")
    f.status = "rejected"
    await db.commit()
    return {"detail": "Rejected"}


@router.delete("/{friendship_id}")
async def remove_friend(
    friendship_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Friendship).where(Friendship.id == friendship_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(404, "Not found")
    await db.delete(f)
    await db.commit()
    return {"detail": "Removed"}
