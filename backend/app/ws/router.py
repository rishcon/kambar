import json
import uuid as _uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_

from app.database import get_db
from app.core.security import decode_access_token
from app.ws.manager import manager
from app.ws.handlers import handle_event
from app.models.user import User
from app.models.friendship import Friendship

router = APIRouter()


async def _broadcast_presence(db: AsyncSession, user: User, status: str) -> None:
    """Notify all online friends about this user's new status."""
    result = await db.execute(
        select(Friendship).where(
            or_(
                Friendship.requester_id == user.id,
                Friendship.addressee_id == user.id,
            ),
            Friendship.status == "accepted",
        )
    )
    friendships = result.scalars().all()
    event = {
        "type": "presence.update",
        "payload": {"user_id": str(user.id), "status": status},
    }
    for f in friendships:
        friend_id = str(f.addressee_id if f.requester_id == user.id else f.requester_id)
        await manager.send_to_user(friend_id, event)


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    # Accept first so we can send proper close codes (not HTTP 403)
    await websocket.accept()

    try:
        payload = decode_access_token(token)
        user_id: str = payload.get("sub")
        if not user_id:
            await websocket.close(code=4001, reason="Invalid token")
            return
    except JWTError:
        await websocket.close(code=4008, reason="Token expired or invalid")
        return

    await manager.connect(websocket, user_id)

    # Set user online if they were offline
    result = await db.execute(select(User).where(User.id == _uuid.UUID(user_id)))
    current_user = result.scalar_one_or_none()
    if current_user and current_user.status == "offline":
        current_user.status = "online"
        await db.commit()
        await db.refresh(current_user)
        await _broadcast_presence(db, current_user, "online")

    # Tell the current user their effective presence too, so the client
    # immediately syncs its own status after page reload.
    if current_user:
        await manager.send_to_user(user_id, {
            "type": "presence.update",
            "payload": {
                "user_id": str(current_user.id),
                "status": current_user.status,
            },
        })

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
                event_type = data.get("type")
                payload_data = data.get("payload", {})
                if event_type:
                    await handle_event(event_type, payload_data, user_id, db)
            except json.JSONDecodeError:
                await manager.send_to_user(user_id, {
                    "type": "error",
                    "payload": {"message": "Invalid JSON"},
                })
    except WebSocketDisconnect:
        manager.disconnect(user_id)
        # Set user offline and notify friends
        if current_user:
            await db.refresh(current_user)
            if current_user.status not in ("invisible",):
                current_user.status = "offline"
                await db.commit()
                await _broadcast_presence(db, current_user, "offline")
