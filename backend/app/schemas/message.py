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


class PollOptionResponse(BaseModel):
    id: uuid.UUID
    text: str
    votes_count: int
    user_voted: bool
    users_voted: list[AuthorNested] = []

    model_config = {"from_attributes": True}


class PollResponse(BaseModel):
    id: uuid.UUID
    question: str
    options: list[PollOptionResponse]
    total_votes: int

    model_config = {"from_attributes": True}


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
    poll: PollResponse | None = None

    model_config = {"from_attributes": True}


class PollCreate(BaseModel):
    question: str
    options: list[str]

    def validate_poll(self) -> None:
        if not self.question.strip():
            raise ValueError("Poll question cannot be empty")
        if len(self.options) < 2:
            raise ValueError("Poll must have at least 2 options")
        if any(not opt.strip() for opt in self.options):
            raise ValueError("Poll options cannot be empty")


class PollVoteRequest(BaseModel):
    option_id: uuid.UUID


class MessageCreate(BaseModel):
    content: str | None = None
    reply_to_id: uuid.UUID | None = None
    poll: PollCreate | None = None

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
