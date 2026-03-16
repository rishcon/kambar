import uuid
from typing import Any

from loguru import logger
from sqlalchemy.ext.asyncio import AsyncSession

from app.ws.manager import manager
from app.services import message as message_service
from app.services import room as room_service


async def handle_event(
    event_type: str,
    payload: dict[str, Any],
    user_id: str,
    db: AsyncSession,
) -> None:
    """Route incoming WS events to appropriate handlers."""
    handlers = {
        "ping": handle_ping,
        "subscribe": handle_subscribe,
        "unsubscribe": handle_unsubscribe,
        "message.send": handle_message_send,
        "typing.start": handle_typing_start,
        "typing.stop": handle_typing_stop,
        "webrtc.signal": handle_webrtc_signal,
        "voice.state": handle_voice_state,
        # P2P audio calls
        "call.invite": handle_call_relay,
        "call.accept": handle_call_relay,
        "call.reject": handle_call_relay,
        "call.end":    handle_call_relay,
        "call.offer":  handle_call_relay,
        "call.answer": handle_call_relay,
        "call.ice":    handle_call_relay,
        "call.busy":   handle_call_relay,
        # Group voice calls
        "gcall.join":   handle_gcall_join,
        "gcall.leave":  handle_gcall_leave,
        "gcall.state":  handle_gcall_state,
        "gcall.offer":  handle_gcall_relay,
        "gcall.answer": handle_gcall_relay,
        "gcall.ice":    handle_gcall_relay,
    }

    handler = handlers.get(event_type)
    if handler:
        try:
            await handler(payload, user_id, db)
        except Exception as e:
            logger.error(f"WS handler error [{event_type}]: {e}")
            await manager.send_to_user(user_id, {
                "type": "error",
                "payload": {"message": str(e), "event_type": event_type},
            })
    else:
        await manager.send_to_user(user_id, {
            "type": "error",
            "payload": {"message": f"Unknown event type: {event_type}"},
        })


async def handle_ping(payload: dict, user_id: str, db: AsyncSession) -> None:
    await manager.send_to_user(user_id, {"type": "pong"})


async def handle_subscribe(payload: dict, user_id: str, db: AsyncSession) -> None:
    room_id = payload.get("room_id")
    if room_id:
        await manager.subscribe_room(user_id, room_id)
        await manager.send_to_user(user_id, {
            "type": "subscribed",
            "payload": {"room_id": room_id},
        })


async def handle_unsubscribe(payload: dict, user_id: str, db: AsyncSession) -> None:
    room_id = payload.get("room_id")
    if room_id:
        await manager.unsubscribe_room(user_id, room_id)


async def handle_message_send(payload: dict, user_id: str, db: AsyncSession) -> None:
    logger.info(f"[MSG] handle_message_send called by user={user_id}")
    room_id = payload.get("room_id")
    content = payload.get("content", "").strip()
    reply_to_id = payload.get("reply_to_id")

    if not room_id or not content:
        return

    msg = await message_service.create_message(
        db=db,
        room_id=uuid.UUID(room_id),
        author_id=uuid.UUID(user_id),
        content=content,
        reply_to_id=uuid.UUID(reply_to_id) if reply_to_id else None,
    )

    event = {
        "type": "message.new",
        "payload": {
            "id": str(msg.id),
            "room_id": str(msg.room_id),
            "group_id": str(msg.room.group_id),
            "author": {
                "id": str(msg.author.id),
                "username": msg.author.username,
                "nickname": msg.author.nickname,
                "avatar_url": msg.author.avatar_url,
            },
            "content": msg.content,
            "type": msg.type,
            "reply_to_id": str(msg.reply_to_id) if msg.reply_to_id else None,
            "is_edited": False,
            "created_at": msg.created_at.isoformat(),
            "attachments": [],
            "reactions": [],
        },
    }

    await manager.broadcast_room_event(room_id, event)

    # Also notify all group members NOT subscribed to this room
    # so they receive unread badge + notification sound
    try:
        from app.models.group import GroupMember
        from sqlalchemy import select as sa_select
        group_id = str(msg.room.group_id)
        stmt = sa_select(GroupMember.user_id).where(GroupMember.group_id == uuid.UUID(group_id))
        result = await db.execute(stmt)
        member_ids = [str(row[0]) for row in result.all() if str(row[0]) != user_id]
        logger.info(f"[NOTIF] room={room_id} group={group_id} sender={user_id} members={len(member_ids)} online={manager.get_online_users()}")
        sent = await manager.broadcast_to_group_members(member_ids, room_id, event)
        logger.info(f"[NOTIF] sent to {sent} users")
    except Exception as e:
        logger.error(f"[NOTIF] error: {e}")
        import traceback
        traceback.print_exc()


async def handle_typing_start(payload: dict, user_id: str, db: AsyncSession) -> None:
    room_id = payload.get("room_id")
    if not room_id:
        return
    # Fetch display name so clients can show "X is typing..."
    from sqlalchemy import select
    from app.models.user import User
    result = await db.execute(select(User.nickname, User.username).where(User.id == uuid.UUID(user_id)))
    row = result.first()
    display_name = (row.nickname or row.username) if row else "Кто-то"
    event = {
        "type": "typing.start",
        "payload": {"room_id": room_id, "user_id": user_id, "username": display_name},
    }
    await manager.broadcast_room_event(room_id, event)


async def handle_typing_stop(payload: dict, user_id: str, db: AsyncSession) -> None:
    room_id = payload.get("room_id")
    if not room_id:
        return
    event = {
        "type": "typing.stop",
        "payload": {"room_id": room_id, "user_id": user_id},
    }
    await manager.broadcast_room_event(room_id, event)


async def handle_webrtc_signal(payload: dict, user_id: str, db: AsyncSession) -> None:
    """Relay WebRTC signaling messages to target user."""
    target_user_id = payload.get("target_user_id")
    if not target_user_id:
        return

    event = {
        "type": "webrtc.signal",
        "payload": {
            "from_user_id": user_id,
            "signal_type": payload.get("signal_type"),
            "data": payload.get("data"),
            "room_id": payload.get("room_id"),
        },
    }
    await manager.send_to_user(target_user_id, event)


async def handle_voice_state(payload: dict, user_id: str, db: AsyncSession) -> None:
    room_id = payload.get("room_id")
    if not room_id:
        return

    event = {
        "type": "voice.state_update",
        "payload": {
            "user_id": user_id,
            "room_id": room_id,
            "is_muted": payload.get("is_muted"),
            "is_deafened": payload.get("is_deafened"),
            "is_screen_sharing": payload.get("is_screen_sharing"),
            "is_video_on": payload.get("is_video_on"),
        },
    }
    await manager.broadcast_room_event(room_id, event)


async def handle_call_relay(payload: dict, user_id: str, db: AsyncSession) -> None:
    """Relay call signaling events directly to the target user (pure P2P relay)."""
    target_user_id = payload.get("target_user_id")
    if not target_user_id:
        return

    event_type = payload.get("_type", "call.signal")

    # Attach the sender so the receiver knows who it's from
    await manager.send_to_user(target_user_id, {
        "type": event_type,
        "payload": {**payload, "from_user_id": user_id},
    })


# ──────────────────────────────────────────────────────────────────────────────
# Group voice call state (in-memory)
# group_id -> {"started_at", "initiator_id", "initiator_name", "participants"}
# ──────────────────────────────────────────────────────────────────────────────
_active_group_calls: dict[str, dict[str, object]] = {}


def _get_group_call_snapshot(group_id: str) -> dict[str, object] | None:
    call = _active_group_calls.get(group_id)
    if not call:
        return None
    participants = list((call.get("participants") or {}).values())
    return {
        "group_id": group_id,
        "participants": participants,
        "started_at": call.get("started_at"),
        "initiator_id": call.get("initiator_id"),
        "initiator_name": call.get("initiator_name"),
    }


async def handle_gcall_join(payload: dict, user_id: str, db: AsyncSession) -> None:
    """User joins a group voice call. Notifies existing participants and returns the current list."""
    from app.models.group import GroupMember
    from sqlalchemy import select
    from datetime import datetime, timezone

    group_id = payload.get("group_id")
    username = payload.get("username", "")
    avatar_url = payload.get("avatar_url")

    if not group_id:
        return

    call = _active_group_calls.get(group_id)
    if not call:
        call = {
            "started_at": datetime.now(timezone.utc).isoformat(),
            "initiator_id": user_id,
            "initiator_name": username,
            "participants": {},
        }
        _active_group_calls[group_id] = call

    participants_map = call["participants"]
    assert isinstance(participants_map, dict)

    current_participants = list(participants_map.values())

    participants_map[user_id] = {
        "userId": user_id,
        "username": username,
        "avatarUrl": avatar_url,
    }

    # Confirm join + send current participants to the new joiner
    await manager.send_to_user(user_id, {
        "type": "gcall.joined",
        "payload": {
            "group_id": group_id,
            "group_name": payload.get("group_name"),
            "participants": current_participants,
            "started_at": call.get("started_at"),
            "initiator_id": call.get("initiator_id"),
            "initiator_name": call.get("initiator_name"),
        },
    })

    # Notify all existing participants about the new peer
    for p in current_participants:
        await manager.send_to_user(p["userId"], {
            "type": "gcall.peer_joined",
            "payload": {
                "group_id": group_id,
                "user_id": user_id,
                "username": username,
                "avatar_url": avatar_url,
            },
        })

    # Notify ALL group members (who are not in the call) about the active call
    stmt = select(GroupMember.user_id).where(GroupMember.group_id == group_id)
    result = await db.execute(stmt)
    member_ids = [str(row[0]) for row in result.all()]

    call_user_ids = set(participants_map.keys())
    snapshot = _get_group_call_snapshot(group_id) or {"participants": []}
    all_participants_info = snapshot["participants"]

    # Look up group name for the notification
    from app.models.group import Group
    group_result = await db.execute(select(Group.name).where(Group.id == group_id))
    group_name_row = group_result.first()
    group_name = group_name_row[0] if group_name_row else "Группа"

    for mid in member_ids:
        if mid not in call_user_ids:
            await manager.send_to_user(mid, {
                "type": "gcall.ring",
                "payload": {
                    "group_id": group_id,
                    "group_name": group_name,
                    "caller_id": user_id,
                    "caller_name": username,
                    "caller_avatar": avatar_url,
                    "participants": all_participants_info,
                    "started_at": snapshot.get("started_at"),
                    "initiator_id": snapshot.get("initiator_id"),
                    "initiator_name": snapshot.get("initiator_name"),
                },
            })


async def handle_gcall_leave(payload: dict, user_id: str, db: AsyncSession) -> None:
    """User leaves a group voice call."""
    from app.models.group import GroupMember
    from sqlalchemy import select

    group_id = payload.get("group_id")
    call = _active_group_calls.get(group_id)
    if not group_id or not call:
        return

    participants_map = call.get("participants")
    assert isinstance(participants_map, dict)
    participants_map.pop(user_id, None)

    remaining = list(participants_map.values())
    for p in remaining:
        await manager.send_to_user(p["userId"], {
            "type": "gcall.peer_left",
            "payload": {"group_id": group_id, "user_id": user_id},
        })

    if not participants_map:
        del _active_group_calls[group_id]
        # Notify all group members that the call ended
        stmt = select(GroupMember.user_id).where(GroupMember.group_id == group_id)
        result = await db.execute(stmt)
        member_ids = [str(row[0]) for row in result.all()]
        for mid in member_ids:
            await manager.send_to_user(mid, {
                "type": "gcall.ended",
                "payload": {"group_id": group_id},
            })


async def handle_gcall_state(payload: dict, user_id: str, db: AsyncSession) -> None:
    """Return current participant list for a group call (polling / reconnect)."""
    from app.models.group import Group
    from sqlalchemy import select

    group_id = payload.get("group_id")
    if not group_id:
        return
    snapshot = _get_group_call_snapshot(group_id)
    group_result = await db.execute(select(Group.name).where(Group.id == group_id))
    group_name_row = group_result.first()
    group_name = group_name_row[0] if group_name_row else payload.get("group_name") or "Группа"
    await manager.send_to_user(user_id, {
        "type": "gcall.state",
        "payload": {
            "group_id": group_id,
            "group_name": group_name,
            "participants": snapshot["participants"] if snapshot else [],
            "started_at": snapshot.get("started_at") if snapshot else None,
            "initiator_id": snapshot.get("initiator_id") if snapshot else None,
            "initiator_name": snapshot.get("initiator_name") if snapshot else None,
        },
    })


async def handle_gcall_relay(payload: dict, user_id: str, db: AsyncSession) -> None:
    """Relay gcall signaling (offer/answer/ice) to a specific peer."""
    target_user_id = payload.get("target_user_id")
    if not target_user_id:
        return
    event_type = payload.get("_type", "gcall.signal")
    await manager.send_to_user(target_user_id, {
        "type": event_type,
        "payload": {**payload, "from_user_id": user_id},
    })
