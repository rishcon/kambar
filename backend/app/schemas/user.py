import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, field_validator
import re


class UserPublic(BaseModel):
    id: uuid.UUID
    username: str
    nickname: str
    avatar_url: str | None
    bio: str | None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UserPrivate(UserPublic):
    email: str
    is_email_verified: bool
    role: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class UpdateProfileRequest(BaseModel):
    nickname: str | None = None
    bio: str | None = None
    status: str | None = None

    @field_validator("nickname")
    @classmethod
    def validate_nickname(cls, v: str | None) -> str | None:
        if v is not None:
            v = v.strip()
            if len(v) < 1 or len(v) > 64:
                raise ValueError("Nickname must be 1–64 characters")
        return v

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str | None) -> str | None:
        if v is not None and v not in ("online", "offline", "busy", "invisible"):
            raise ValueError("Invalid status")
        return v


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class UserSearchResult(BaseModel):
    users: list[UserPublic]
    total: int
