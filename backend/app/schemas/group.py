import uuid
from datetime import datetime
from pydantic import BaseModel, field_validator


class GroupCreate(BaseModel):
    name: str
    description: str | None = None
    is_public: bool = True
    is_dm: bool = False

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2 or len(v) > 100:
            raise ValueError("Group name must be 2–100 characters")
        return v


class GroupUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_public: bool | None = None


class GroupResponse(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    icon_url: str | None
    owner_id: uuid.UUID
    is_public: bool
    is_dm: bool = False
    invite_code: str | None
    created_at: datetime
    member_count: int = 0
    dm_partner: "UserPublicNested | None" = None

    model_config = {"from_attributes": True}


class GroupMemberResponse(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    user_id: uuid.UUID
    role: str
    nickname: str | None
    joined_at: datetime
    user: "UserPublicNested"

    model_config = {"from_attributes": True}


class UserPublicNested(BaseModel):
    id: uuid.UUID
    username: str
    nickname: str
    avatar_url: str | None
    status: str

    model_config = {"from_attributes": True}


class UpdateMemberRoleRequest(BaseModel):
    role: str

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        if v not in ("member", "moderator", "admin"):
            raise ValueError("Role must be member, moderator, or admin")
        return v


class InviteUserRequest(BaseModel):
    user_id: uuid.UUID


class JoinGroupRequest(BaseModel):
    invite_code: str


GroupMemberResponse.model_rebuild()
GroupResponse.model_rebuild()
