import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user, get_group_member
from app.schemas.room import RoomCreate, RoomUpdate, RoomResponse, VoiceParticipant
from app.services import room as room_service
from app.models.user import User
from app.models.group import GroupMember

router = APIRouter(tags=["rooms"])


@router.get("/groups/{group_id}/rooms", response_model=list[RoomResponse])
async def get_rooms(
    group_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    return await room_service.get_rooms_by_group(db=db, group_id=group_id, user_role=member.role)


@router.post("/groups/{group_id}/rooms", response_model=RoomResponse, status_code=201)
async def create_room(
    group_id: uuid.UUID,
    body: RoomCreate,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    return await room_service.create_room(
        db=db, group_id=group_id, name=body.name, room_type=body.type,
        is_private=body.is_private, position=body.position, actor_role=member.role,
    )


@router.patch("/groups/{group_id}/rooms/{room_id}", response_model=RoomResponse)
async def update_room(
    group_id: uuid.UUID,
    room_id: uuid.UUID,
    body: RoomUpdate,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    room = await room_service.get_room(db=db, room_id=room_id)
    return await room_service.update_room(
        db=db, room=room, actor_role=member.role,
        name=body.name, is_private=body.is_private, position=body.position,
    )


@router.delete("/groups/{group_id}/rooms/{room_id}", status_code=204)
async def delete_room(
    group_id: uuid.UUID,
    room_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    room = await room_service.get_room(db=db, room_id=room_id)
    await room_service.delete_room(db=db, room=room, actor_role=member.role)


@router.get("/rooms/{room_id}/voice/participants", response_model=list[VoiceParticipant])
async def get_voice_participants(
    room_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    participants = await room_service.get_voice_participants(db=db, room_id=room_id)
    return [VoiceParticipant(**p) for p in participants]


@router.post("/rooms/{room_id}/voice/join", status_code=204)
async def join_voice(
    room_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from app.ws.manager import manager
    session = await room_service.join_voice_room(db=db, room_id=room_id, user_id=current_user.id)
    # Broadcast to room
    await manager.broadcast_room_event(str(room_id), {
        "type": "voice.user_joined",
        "payload": {
            "room_id": str(room_id),
            "user_id": str(current_user.id),
            "username": current_user.username,
            "nickname": current_user.nickname,
            "avatar_url": current_user.avatar_url,
        },
    })


@router.post("/rooms/{room_id}/voice/leave", status_code=204)
async def leave_voice(
    room_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from app.ws.manager import manager
    await room_service.leave_voice_room(db=db, room_id=room_id, user_id=current_user.id)
    await manager.broadcast_room_event(str(room_id), {
        "type": "voice.user_left",
        "payload": {"room_id": str(room_id), "user_id": str(current_user.id)},
    })
