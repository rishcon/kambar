import json
import asyncio
import uuid
from typing import Any

from fastapi import WebSocket
from loguru import logger

from app.redis import get_redis


class ConnectionManager:
    """
    Manages WebSocket connections with Redis PubSub for horizontal scaling.
    Each client has one WS connection. Messages are broadcast via Redis channels.
    """

    def __init__(self):
        # Maps user_id -> WebSocket
        self._connections: dict[str, WebSocket] = {}
        # Maps user_id -> set of subscribed room/group channels
        self._subscriptions: dict[str, set[str]] = {}
        self._pubsub = None
        self._listener_task: asyncio.Task | None = None

    async def connect(self, websocket: WebSocket, user_id: str) -> None:
        # accept() is already called in the router before auth check
        self._connections[user_id] = websocket
        self._subscriptions[user_id] = set()
        logger.info(f"WS connected: user={user_id}, total={len(self._connections)}")

        # Send initial connection ack
        await self.send_to_user(user_id, {"type": "connected", "payload": {"user_id": user_id}})

    def disconnect(self, user_id: str) -> None:
        self._connections.pop(user_id, None)
        self._subscriptions.pop(user_id, None)
        logger.info(f"WS disconnected: user={user_id}, total={len(self._connections)}")

    async def send_to_user(self, user_id: str, data: dict[str, Any]) -> None:
        ws = self._connections.get(user_id)
        if ws:
            try:
                await ws.send_json(data)
            except Exception as e:
                logger.warning(f"Failed to send to user {user_id}: {e}")
                self.disconnect(user_id)

    async def subscribe_room(self, user_id: str, room_id: str) -> None:
        if user_id in self._subscriptions:
            self._subscriptions[user_id].add(f"room:{room_id}")

    async def unsubscribe_room(self, user_id: str, room_id: str) -> None:
        if user_id in self._subscriptions:
            self._subscriptions[user_id].discard(f"room:{room_id}")

    async def publish(self, channel: str, event: dict[str, Any]) -> None:
        """Publish event to Redis channel — broadcasts to all subscribed clients."""
        redis = await get_redis()
        await redis.publish(channel, json.dumps(event))

    async def publish_to_room(self, room_id: str, event: dict[str, Any]) -> None:
        await self.publish(f"room:{room_id}", event)

    async def publish_to_user(self, user_id: str, event: dict[str, Any]) -> None:
        await self.publish(f"user:{user_id}", event)

    async def start_listener(self) -> None:
        """Start Redis PubSub listener in background."""
        redis = await get_redis()
        self._pubsub = redis.pubsub()
        # Subscribe to user-specific channels for currently connected users
        self._listener_task = asyncio.create_task(self._listen())

    async def _listen(self) -> None:
        """Listen for messages from Redis and deliver to WS clients."""
        redis = await get_redis()
        pubsub = redis.pubsub()

        # Subscribe to all channels that current users are subscribed to
        channels = set()
        for user_id, subs in self._subscriptions.items():
            channels.update(subs)
            channels.add(f"user:{user_id}")

        if channels:
            await pubsub.subscribe(*channels)

        async for message in pubsub.listen():
            if message["type"] != "message":
                continue
            channel: str = message["channel"]
            try:
                event = json.loads(message["data"])
            except json.JSONDecodeError:
                continue

            # Find subscribers to this channel
            for user_id, subs in list(self._subscriptions.items()):
                if channel in subs or channel == f"user:{user_id}":
                    await self.send_to_user(user_id, event)

    async def broadcast_room_event(self, room_id: str, event: dict[str, Any]) -> None:
        """
        Directly broadcast to in-process connections subscribed to a room.
        For multi-instance setups use publish_to_room instead.
        """
        channel = f"room:{room_id}"
        for user_id, subs in list(self._subscriptions.items()):
            if channel in subs:
                await self.send_to_user(user_id, event)

    async def broadcast_to_group_members(
        self,
        member_ids: list[str],
        room_id: str,
        event: dict[str, Any],
    ) -> int:
        """
        Send event to all online group members who are NOT subscribed to the room.
        This ensures unread notifications reach users not currently viewing the chat.
        Returns count of users notified.
        """
        channel = f"room:{room_id}"
        count = 0
        for mid in member_ids:
            subs = self._subscriptions.get(mid, set())
            if channel not in subs and mid in self._connections:
                await self.send_to_user(mid, event)
                count += 1
        return count

    def get_online_users(self) -> list[str]:
        return list(self._connections.keys())

    def is_online(self, user_id: str) -> bool:
        return user_id in self._connections

    def effective_status(self, user_id: str, db_status: str) -> str:
        """Return the user's actual status: db_status if connected, else 'offline'.
        Invisible users are always shown as offline to others."""
        if db_status == "invisible":
            return "offline"
        if self.is_online(user_id):
            return db_status
        return "offline"


manager = ConnectionManager()
