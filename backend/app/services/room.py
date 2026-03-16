import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.models.room import Room, RoomPermission
from app.models.voice import VoiceSession
from app.models.user import User
from app.core.exceptions import NotFoundError, ForbiddenError
from app.core.permissions import can_manage_rooms


async def create_room(
    db: AsyncSession,
    group_id: uuid.UUID,
    name: str,
    room_type: str,
    is_private: bool,
    position: int,
    actor_role: str,
) -> Room:
    if not can_manage_rooms(actor_role):
        raise ForbiddenError("You don't have permission to create rooms")

    room = Room(
        group_id=group_id,
        name=name,
        type=room_type,
        is_private=is_private,
        position=position,
    )
    db.add(room)
    await db.commit()
    await db.refresh(room)
    return room


async def get_rooms_by_group(db: AsyncSession, group_id: uuid.UUID, user_role: str) -> list[Room]:
    stmt = select(Room).where(Room.group_id == group_id).order_by(Room.position, Room.type)
    if user_role in ("member",):
        stmt = stmt.where(Room.is_private == False)
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_room(db: AsyncSession, room_id: uuid.UUID) -> Room:
    result = await db.execute(select(Room).where(Room.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise NotFoundError("Room not found")
    return room


async def update_room(
    db: AsyncSession,
    room: Room,
    actor_role: str,
    name: str | None = None,
    is_private: bool | None = None,
    position: int | None = None,
) -> Room:
    if not can_manage_rooms(actor_role):
        raise ForbiddenError("Insufficient permissions")
    if name is not None:
        room.name = name
    if is_private is not None:
        room.is_private = is_private
    if position is not None:
        room.position = position
    await db.commit()
    await db.refresh(room)
    return room


async def delete_room(db: AsyncSession, room: Room, actor_role: str) -> None:
    if not can_manage_rooms(actor_role):
        raise ForbiddenError("Insufficient permissions")
    await db.delete(room)
    await db.commit()


async def get_voice_participants(db: AsyncSession, room_id: uuid.UUID) -> list[dict]:
    result = await db.execute(
        select(VoiceSession, User)
        .join(User, VoiceSession.user_id == User.id)
        .where(VoiceSession.room_id == room_id, VoiceSession.left_at == None)
    )
    participants = []
    for session, user in result.all():
        participants.append({
            "user_id": user.id,
            "username": user.username,
            "nickname": user.nickname,
            "avatar_url": user.avatar_url,
            "is_muted": session.is_muted,
            "is_deafened": session.is_deafened,
            "is_screen_sharing": session.is_screen_sharing,
            "is_video_on": session.is_video_on,
        })
    return participants


async def join_voice_room(db: AsyncSession, room_id: uuid.UUID, user_id: uuid.UUID) -> VoiceSession:
    # Leave any existing voice sessions first
    existing = await db.execute(
        select(VoiceSession).where(VoiceSession.user_id == user_id, VoiceSession.left_at == None)
    )
    for session in existing.scalars().all():
        from datetime import datetime, timezone
        session.left_at = datetime.now(timezone.utc)

    session = VoiceSession(room_id=room_id, user_id=user_id)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def leave_voice_room(db: AsyncSession, room_id: uuid.UUID, user_id: uuid.UUID) -> None:
    from datetime import datetime, timezone
    result = await db.execute(
        select(VoiceSession).where(
            VoiceSession.room_id == room_id,
            VoiceSession.user_id == user_id,
            VoiceSession.left_at == None,
        )
    )
    session = result.scalar_one_or_none()
    if session:
        session.left_at = datetime.now(timezone.utc)
        await db.commit()


async def update_voice_state(
    db: AsyncSession,
    room_id: uuid.UUID,
    user_id: uuid.UUID,
    is_muted: bool | None = None,
    is_deafened: bool | None = None,
    is_screen_sharing: bool | None = None,
    is_video_on: bool | None = None,
) -> VoiceSession | None:
    result = await db.execute(
        select(VoiceSession).where(
            VoiceSession.room_id == room_id,
            VoiceSession.user_id == user_id,
            VoiceSession.left_at == None,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        return None
    if is_muted is not None:
        session.is_muted = is_muted
    if is_deafened is not None:
        session.is_deafened = is_deafened
    if is_screen_sharing is not None:
        session.is_screen_sharing = is_screen_sharing
    if is_video_on is not None:
        session.is_video_on = is_video_on
    await db.commit()
    return session
