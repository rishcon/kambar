"""DM routes - mounted at /api/v1/groups/dm to avoid conflict with /{group_id}"""
import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.group import GroupResponse, UserPublicNested
from app.services import group as group_service
from app.models.user import User
from app.models.group import GroupMember

router = APIRouter(tags=["groups"])


async def _get_dm_partner(db: AsyncSession, group_id: uuid.UUID, current_user_id: uuid.UUID) -> User | None:
    result = await db.execute(
        select(User)
        .join(GroupMember, User.id == GroupMember.user_id)
        .where(GroupMember.group_id == group_id, GroupMember.user_id != current_user_id)
        .limit(1)
    )
    return result.scalar_one_or_none()


@router.get("", response_model=list[GroupResponse])
async def get_my_dms(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    groups = await group_service.get_user_dms(db=db, user_id=current_user.id)
    result = []
    for g in groups:
        count = await group_service.get_member_count(db=db, group_id=g.id)
        partner = await _get_dm_partner(db, g.id, current_user.id)
        dm_partner_data = UserPublicNested(
            id=partner.id,
            username=partner.username,
            nickname=partner.nickname,
            avatar_url=partner.avatar_url,
            status=manager.effective_status(str(partner.id), partner.status),
        ) if partner else None
        result.append(GroupResponse(
            id=g.id, name=g.name, description=g.description, icon_url=g.icon_url,
            owner_id=g.owner_id, is_public=g.is_public, is_dm=g.is_dm,
            invite_code=None, created_at=g.created_at, member_count=count,
            dm_partner=dm_partner_data,
        ))
    return result


@router.post("/{user_id}", response_model=GroupResponse)
async def start_dm(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_or_create_dm_group(db=db, user1_id=current_user.id, user2_id=user_id)
    count = await group_service.get_member_count(db=db, group_id=group.id)
    partner = await _get_dm_partner(db, group.id, current_user.id)
    dm_partner_data = UserPublicNested(
        id=partner.id,
        username=partner.username,
        nickname=partner.nickname,
        avatar_url=partner.avatar_url,
        status=manager.effective_status(str(partner.id), partner.status),
    ) if partner else None
    return GroupResponse(
        id=group.id, name=group.name, description=group.description,
        icon_url=group.icon_url, owner_id=group.owner_id, is_public=group.is_public,
        is_dm=group.is_dm, invite_code=None, created_at=group.created_at, member_count=count,
        dm_partner=dm_partner_data,
    )
