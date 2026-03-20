import uuid
from fastapi import APIRouter, Depends, Query, UploadFile, File, Form
from loguru import logger
from sqlalchemy import select as sa_select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user, get_group_member
from app.schemas.message import (
    MessageCreate, MessageEdit, MessageResponse, MessageListResponse,
    AttachmentResponse, ReactionRequest, PollVoteRequest
)
from app.services import message as message_service
from app.services.storage import upload_file
from app.ws.manager import manager
from app.models.user import User
from app.models.group import GroupMember

router = APIRouter(prefix="/rooms", tags=["messages"])


def _serialize_message(msg, current_user_id: uuid.UUID) -> MessageResponse:
    # Build reactions with counts
    reaction_map: dict[str, dict] = {}
    for r in msg.reactions:
        if r.emoji not in reaction_map:
            reaction_map[r.emoji] = {"emoji": r.emoji, "count": 0, "user_reacted": False}
        reaction_map[r.emoji]["count"] += 1
        if r.user_id == current_user_id:
            reaction_map[r.emoji]["user_reacted"] = True

    return MessageResponse(
        id=msg.id,
        room_id=msg.room_id,
        author={
            "id": msg.author.id,
            "username": msg.author.username,
            "nickname": msg.author.nickname,
            "avatar_url": msg.author.avatar_url,
        },
        content=msg.content,
        type=msg.type,
        reply_to_id=msg.reply_to_id,
        is_edited=msg.is_edited,
        is_deleted=msg.is_deleted,
        created_at=msg.created_at,
        edited_at=msg.edited_at,
        attachments=[
            AttachmentResponse(
                id=a.id, url=a.url, filename=a.filename,
                content_type=a.content_type, size_bytes=a.size_bytes,
            )
            for a in msg.attachments
        ],
        reactions=list(reaction_map.values()),
        poll={
            "id": msg.poll.id,
            "question": msg.poll.question,
            "options": [
                {
                    "id": opt.id,
                    "text": opt.text,
                    "votes_count": len(opt.votes),
                    "user_voted": any(v.user_id == current_user_id for v in opt.votes),
                    "users_voted": [
                        {
                            "id": v.user.id,
                            "username": v.user.username,
                            "nickname": v.user.nickname,
                            "avatar_url": getattr(v.user, "avatar_url", None),
                        }
                        for v in opt.votes if v.user
                    ]
                }
                for opt in msg.poll.options
            ],
            "total_votes": sum(len(opt.votes) for opt in msg.poll.options)
        } if getattr(msg, "poll", None) else None,
    )


@router.get("/unread", response_model=dict[str, int])
async def get_unread_counts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return unread message counts per group for the current user."""
    return await message_service.get_unread_counts(db=db, user_id=current_user.id)


@router.get("/{room_id}/messages", response_model=MessageListResponse)
async def get_messages(
    room_id: uuid.UUID,
    limit: int = Query(50, ge=1, le=100),
    before: uuid.UUID | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    messages, has_more = await message_service.get_messages(
        db=db, room_id=room_id, limit=limit, before_id=before,
    )
    serialized = [_serialize_message(m, current_user.id) for m in messages]
    next_cursor = messages[0].id if has_more and messages else None
    return MessageListResponse(messages=serialized, has_more=has_more, next_cursor=next_cursor)


@router.post("/{room_id}/messages", response_model=MessageResponse, status_code=201)
async def send_message(
    room_id: uuid.UUID,
    body: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if (not body.content or not body.content.strip()) and not body.poll:
        from fastapi import HTTPException
        raise HTTPException(400, "Message content cannot be empty")

    msg = await message_service.create_message(
        db=db, room_id=room_id, author_id=current_user.id,
        content=body.content.strip() if body.content else None, reply_to_id=body.reply_to_id,
        poll_data=body.poll.model_dump() if body.poll else None,
    )
    serialized = _serialize_message(msg, current_user.id)

    # Broadcast via WebSocket to room subscribers
    group_id = str(msg.room.group_id)
    event_payload = serialized.model_dump(mode="json")
    event_payload["group_id"] = group_id
    event = {"type": "message.new", "payload": event_payload}
    await manager.broadcast_room_event(str(room_id), event)

    # Also notify group members NOT subscribed to this room (for unread badges)
    stmt = sa_select(GroupMember.user_id).where(GroupMember.group_id == uuid.UUID(group_id))
    result = await db.execute(stmt)
    member_ids = [str(row[0]) for row in result.all() if str(row[0]) != str(current_user.id)]
    await manager.broadcast_to_group_members(member_ids, str(room_id), event)

    return serialized


@router.post("/{room_id}/messages/upload", response_model=MessageResponse, status_code=201)
async def upload_message_file(
    room_id: uuid.UUID,
    file: UploadFile = File(...),
    content: str | None = Form(None),
    reply_to_id: uuid.UUID | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await file.read()
    if len(data) > 50 * 1024 * 1024:  # 50MB
        from fastapi import HTTPException
        raise HTTPException(400, "File too large (max 50MB)")

    url, key = upload_file(
        file_data=data,
        filename=file.filename or "file",
        content_type=file.content_type or "application/octet-stream",
        room_id=room_id,
    )

    content_type = file.content_type or "application/octet-stream"
    if content_type.startswith("image/"):
        msg_type = "image"
    elif content_type.startswith("video/"):
        msg_type = "file"
    elif content_type.startswith("audio/"):
        msg_type = "file"
    else:
        msg_type = "file"

    msg = await message_service.create_message(
        db=db, room_id=room_id, author_id=current_user.id,
        content=content.strip() if content and content.strip() else None,
        reply_to_id=reply_to_id,
        msg_type=msg_type,
    )
    await message_service.add_attachment(
        db=db, message_id=msg.id, url=url,
        filename=file.filename or "file",
        content_type=content_type,
        size_bytes=len(data),
    )
    msg = await message_service.get_message_with_author(db, msg.id)
    serialized = _serialize_message(msg, current_user.id)

    group_id = str(msg.room.group_id)
    event_payload = serialized.model_dump(mode="json")
    event_payload["group_id"] = group_id
    event = {"type": "message.new", "payload": event_payload}
    await manager.broadcast_room_event(str(room_id), event)

    # Notify group members NOT subscribed to this room
    stmt = sa_select(GroupMember.user_id).where(GroupMember.group_id == uuid.UUID(group_id))
    result = await db.execute(stmt)
    member_ids = [str(row[0]) for row in result.all() if str(row[0]) != str(current_user.id)]
    await manager.broadcast_to_group_members(member_ids, str(room_id), event)

    return serialized


@router.patch("/{room_id}/messages/{message_id}", response_model=MessageResponse)
async def edit_message(
    room_id: uuid.UUID,
    message_id: uuid.UUID,
    body: MessageEdit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    msg = await message_service.edit_message(
        db=db, message_id=message_id, author_id=current_user.id, content=body.content,
    )
    serialized = _serialize_message(msg, current_user.id)
    await manager.broadcast_room_event(str(room_id), {
        "type": "message.edit",
        "payload": serialized.model_dump(mode="json"),
    })
    return serialized


@router.delete("/{room_id}/messages/{message_id}", status_code=204)
async def delete_message(
    room_id: uuid.UUID,
    message_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await message_service.delete_message(
        db=db, message_id=message_id, user_id=current_user.id,
    )
    await manager.broadcast_room_event(str(room_id), {
        "type": "message.delete",
        "payload": {"id": str(message_id), "room_id": str(room_id)},
    })


@router.post("/{room_id}/messages/{message_id}/reactions", status_code=204)
async def add_reaction(
    room_id: uuid.UUID,
    message_id: uuid.UUID,
    body: ReactionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await message_service.add_reaction(db=db, message_id=message_id, user_id=current_user.id, emoji=body.emoji)
    await manager.broadcast_room_event(str(room_id), {
        "type": "reaction.add",
        "payload": {"message_id": str(message_id), "user_id": str(current_user.id), "emoji": body.emoji},
    })


@router.delete("/{room_id}/messages/{message_id}/reactions/{emoji}", status_code=204)
async def remove_reaction(
    room_id: uuid.UUID,
    message_id: uuid.UUID,
    emoji: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await message_service.remove_reaction(db=db, message_id=message_id, user_id=current_user.id, emoji=emoji)
    await manager.broadcast_room_event(str(room_id), {
        "type": "reaction.remove",
        "payload": {"message_id": str(message_id), "user_id": str(current_user.id), "emoji": emoji},
    })


@router.post("/{room_id}/polls/{poll_id}/vote", status_code=204)
async def vote_poll(
    room_id: uuid.UUID,
    poll_id: uuid.UUID,
    body: PollVoteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    prev_opt, current_opt = await message_service.vote_poll_option(db=db, poll_id=poll_id, option_id=body.option_id, user_id=current_user.id)
    await manager.broadcast_room_event(str(room_id), {
        "type": "poll.vote",
        "payload": {
            "room_id": str(room_id),
            "poll_id": str(poll_id),
            "option_id": str(current_opt) if current_opt else None,
            "previous_option_id": str(prev_opt) if prev_opt else None,
            "user": {
                "id": str(current_user.id),
                "username": current_user.username,
                "nickname": current_user.nickname,
                "avatar_url": current_user.avatar_url,
            }
        }
    })


@router.post("/{room_id}/read", status_code=204)
async def mark_read(
    room_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await message_service.mark_room_read(db=db, room_id=room_id, user_id=current_user.id)
