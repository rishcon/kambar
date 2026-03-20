import uuid
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.models.message import Message, MessageAttachment, MessageReaction, MessageRead
from app.models.poll import Poll, PollOption, PollVote
from app.models.user import User
from app.core.exceptions import NotFoundError, ForbiddenError
from app.core.permissions import can_manage_messages


async def create_message(
    db: AsyncSession,
    room_id: uuid.UUID,
    author_id: uuid.UUID,
    content: str | None = None,
    reply_to_id: uuid.UUID | None = None,
    msg_type: str = "text",
    poll_data: dict | None = None,
) -> Message:
    msg = Message(
        room_id=room_id,
        author_id=author_id,
        content=content,
        type=msg_type,
        reply_to_id=reply_to_id,
    )
    db.add(msg)
    await db.flush()

    if poll_data:
        poll = Poll(
            message_id=msg.id,
            question=poll_data["question"],
        )
        db.add(poll)
        await db.flush()
        
        for option_text in poll_data["options"]:
            opt = PollOption(poll_id=poll.id, text=option_text)
            db.add(opt)
            
        msg.type = "poll"

    await db.commit()
    # Reload with relationships
    return await get_message_with_author(db, msg.id)


async def get_message_with_author(db: AsyncSession, message_id: uuid.UUID) -> Message:
    result = await db.execute(
        select(Message)
        .execution_options(populate_existing=True)
        .options(
            selectinload(Message.author),
            selectinload(Message.attachments),
            selectinload(Message.reactions).selectinload(MessageReaction.user),
            selectinload(Message.poll).selectinload(Poll.options).selectinload(PollOption.votes).selectinload(PollVote.user),
            selectinload(Message.room),
        )
        .where(Message.id == message_id)
    )
    msg = result.scalar_one_or_none()
    if not msg:
        raise NotFoundError("Message not found")
    return msg


async def get_messages(
    db: AsyncSession,
    room_id: uuid.UUID,
    limit: int = 50,
    before_id: uuid.UUID | None = None,
) -> tuple[list[Message], bool]:
    stmt = (
        select(Message)
        .options(
            selectinload(Message.author),
            selectinload(Message.attachments),
            selectinload(Message.reactions).selectinload(MessageReaction.user),
            selectinload(Message.poll).selectinload(Poll.options).selectinload(PollOption.votes).selectinload(PollVote.user),
        )
        .where(Message.room_id == room_id, Message.is_deleted == False)
        .order_by(Message.created_at.desc())
        .limit(limit + 1)
    )

    if before_id:
        before_result = await db.execute(select(Message.created_at).where(Message.id == before_id))
        before_ts = before_result.scalar_one_or_none()
        if before_ts:
            stmt = stmt.where(Message.created_at < before_ts)

    result = await db.execute(stmt)
    messages = list(result.scalars().all())

    has_more = len(messages) > limit
    if has_more:
        messages = messages[:limit]

    return list(reversed(messages)), has_more


async def edit_message(
    db: AsyncSession,
    message_id: uuid.UUID,
    author_id: uuid.UUID,
    content: str,
    actor_role: str | None = None,
) -> Message:
    result = await db.execute(select(Message).where(Message.id == message_id))
    msg = result.scalar_one_or_none()
    if not msg:
        raise NotFoundError("Message not found")

    is_author = msg.author_id == author_id
    if not is_author:
        raise ForbiddenError("You can only edit your own messages")

    msg.content = content
    msg.is_edited = True
    msg.edited_at = datetime.now(timezone.utc)
    await db.commit()
    return await get_message_with_author(db, message_id)


async def delete_message(
    db: AsyncSession,
    message_id: uuid.UUID,
    user_id: uuid.UUID,
    actor_role: str | None = None,
) -> None:
    result = await db.execute(select(Message).where(Message.id == message_id))
    msg = result.scalar_one_or_none()
    if not msg:
        raise NotFoundError("Message not found")

    is_author = msg.author_id == user_id
    is_moderator = actor_role and can_manage_messages(actor_role)

    if not is_author and not is_moderator:
        raise ForbiddenError("You cannot delete this message")

    msg.is_deleted = True
    msg.content = None
    await db.commit()


async def add_attachment(
    db: AsyncSession,
    message_id: uuid.UUID,
    url: str,
    filename: str,
    content_type: str | None,
    size_bytes: int | None,
) -> MessageAttachment:
    attachment = MessageAttachment(
        message_id=message_id,
        url=url,
        filename=filename,
        content_type=content_type,
        size_bytes=size_bytes,
    )
    db.add(attachment)
    await db.commit()
    return attachment


async def add_reaction(
    db: AsyncSession,
    message_id: uuid.UUID,
    user_id: uuid.UUID,
    emoji: str,
) -> None:
    existing = await db.execute(
        select(MessageReaction).where(
            MessageReaction.message_id == message_id,
            MessageReaction.user_id == user_id,
            MessageReaction.emoji == emoji,
        )
    )
    if existing.scalar_one_or_none():
        return  # Already reacted

    reaction = MessageReaction(message_id=message_id, user_id=user_id, emoji=emoji)
    db.add(reaction)
    await db.commit()


async def remove_reaction(
    db: AsyncSession,
    message_id: uuid.UUID,
    user_id: uuid.UUID,
    emoji: str,
) -> None:
    result = await db.execute(
        select(MessageReaction).where(
            MessageReaction.message_id == message_id,
            MessageReaction.user_id == user_id,
            MessageReaction.emoji == emoji,
        )
    )
    reaction = result.scalar_one_or_none()
    if reaction:
        await db.delete(reaction)
        await db.commit()


async def mark_room_read(db: AsyncSession, room_id: uuid.UUID, user_id: uuid.UUID) -> None:
    now = datetime.now(timezone.utc)
    existing = await db.execute(
        select(MessageRead).where(
            MessageRead.room_id == room_id,
            MessageRead.user_id == user_id,
        )
    )
    read_record = existing.scalar_one_or_none()
    if read_record:
        read_record.last_read_at = now
    else:
        read_record = MessageRead(room_id=room_id, user_id=user_id, last_read_at=now)
        db.add(read_record)
    await db.commit()


async def get_unread_counts(db: AsyncSession, user_id: uuid.UUID) -> dict[str, int]:
    """Return {group_id: unread_count} for all groups where the user has unread messages."""
    from app.models.group import GroupMember, Group
    from app.models.room import Room

    # Rooms + their group_id for rooms the user is a member of
    member_rooms = await db.execute(
        select(Room.id, Room.group_id)
        .join(Group, Group.id == Room.group_id)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(GroupMember.user_id == user_id, Room.type != "voice")
    )
    rooms = list(member_rooms)  # [(room_id, group_id), ...]
    if not rooms:
        return {}

    room_ids = [r for r, _ in rooms]
    room_to_group = {str(r): str(g) for r, g in rooms}

    # Get last_read_at per room
    reads_result = await db.execute(
        select(MessageRead.room_id, MessageRead.last_read_at)
        .where(MessageRead.user_id == user_id, MessageRead.room_id.in_(room_ids))
    )
    read_map: dict = {str(r): ts for r, ts in reads_result}

    group_counts: dict[str, int] = {}
    for room_id in room_ids:
        rid = str(room_id)
        gid = room_to_group[rid]
        last_read = read_map.get(rid)
        if last_read is None:
            cnt_result = await db.execute(
                select(func.count()).where(
                    Message.room_id == room_id,
                    Message.author_id != user_id,
                    Message.is_deleted == False,
                )
            )
        else:
            cnt_result = await db.execute(
                select(func.count()).where(
                    Message.room_id == room_id,
                    Message.author_id != user_id,
                    Message.created_at > last_read,
                    Message.is_deleted == False,
                )
            )
        count = cnt_result.scalar() or 0
        if count > 0:
            group_counts[gid] = group_counts.get(gid, 0) + count
    return group_counts


async def vote_poll_option(db: AsyncSession, poll_id: uuid.UUID, option_id: uuid.UUID, user_id: uuid.UUID) -> tuple[uuid.UUID | None, uuid.UUID | None]:
    result_opt = await db.execute(
        select(PollOption).where(PollOption.id == option_id, PollOption.poll_id == poll_id)
    )
    opt = result_opt.scalar_one_or_none()
    if not opt:
        raise NotFoundError("Poll option not found")

    poll_opts_query = await db.execute(select(PollOption.id).where(PollOption.poll_id == poll_id))
    poll_opt_ids = [row[0] for row in poll_opts_query.all()]

    previous_option_id = None
    if poll_opt_ids:
        old_votes = await db.execute(
            select(PollVote).where(PollVote.user_id == user_id, PollVote.option_id.in_(poll_opt_ids))
        )
        for old_v in old_votes.scalars():
            previous_option_id = old_v.option_id
            await db.delete(old_v)
            
        await db.flush()

    if previous_option_id == option_id:
        await db.commit()
        return previous_option_id, None

    new_vote = PollVote(option_id=option_id, user_id=user_id)
    db.add(new_vote)
    await db.commit()
    return previous_option_id, option_id
