import uuid
from datetime import datetime
from pydantic import BaseModel


class AuthorNested(BaseModel):
    id: uuid.UUID
    username: str
    nickname: str
    avatar_url: str | None

    model_config = {"from_attributes": True}


class AttachmentResponse(BaseModel):
    id: uuid.UUID
    url: str
    filename: str
    content_type: str | None
    size_bytes: int | None

    model_config = {"from_attributes": True}


class ReactionResponse(BaseModel):
    emoji: str
    count: int
    user_reacted: bool


class MessageResponse(BaseModel):
    id: uuid.UUID
    room_id: uuid.UUID
    author: AuthorNested
    content: str | None
    type: str
    reply_to_id: uuid.UUID | None
    is_edited: bool
    is_deleted: bool
    created_at: datetime
    edited_at: datetime | None
    attachments: list[AttachmentResponse] = []
    reactions: list[ReactionResponse] = []

    model_config = {"from_attributes": True}


class MessageCreate(BaseModel):
    content: str | None = None
    reply_to_id: uuid.UUID | None = None

    def validate_content(self) -> None:
        if not self.content or not self.content.strip():
            raise ValueError("Message content cannot be empty")


class MessageEdit(BaseModel):
    content: str

    def validate_content(self) -> None:
        if not self.content.strip():
            raise ValueError("Message content cannot be empty")


class MessageListResponse(BaseModel):
    messages: list[MessageResponse]
    has_more: bool
    next_cursor: uuid.UUID | None


class ReactionRequest(BaseModel):
    emoji: str

    def validate_emoji(self) -> None:
        if len(self.emoji) > 8:
            raise ValueError("Invalid emoji")
