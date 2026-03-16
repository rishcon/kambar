import uuid
from datetime import datetime
from pydantic import BaseModel, field_validator


class RoomCreate(BaseModel):
    name: str
    type: str = "text"
    is_private: bool = False
    position: int = 0

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        v = v.strip().lower().replace(" ", "-")
        if len(v) < 1 or len(v) > 100:
            raise ValueError("Room name must be 1–100 characters")
        return v

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v not in ("text", "voice", "announcement"):
            raise ValueError("Room type must be text, voice, or announcement")
        return v


class RoomUpdate(BaseModel):
    name: str | None = None
    is_private: bool | None = None
    position: int | None = None


class RoomResponse(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    name: str
    type: str
    is_private: bool
    position: int
    created_at: datetime

    model_config = {"from_attributes": True}


class RoomPermissionResponse(BaseModel):
    id: uuid.UUID
    room_id: uuid.UUID
    role: str
    can_read: bool
    can_write: bool
    can_manage: bool

    model_config = {"from_attributes": True}


class VoiceParticipant(BaseModel):
    user_id: uuid.UUID
    username: str
    nickname: str
    avatar_url: str | None
    is_muted: bool
    is_deafened: bool
    is_screen_sharing: bool
    is_video_on: bool

    model_config = {"from_attributes": True}
