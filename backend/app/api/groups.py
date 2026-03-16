import uuid
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user, get_group_member
from app.schemas.group import (
    GroupCreate, GroupUpdate, GroupResponse,
    GroupMemberResponse, UpdateMemberRoleRequest, InviteUserRequest, JoinGroupRequest,
)
from app.services import group as group_service
from app.services.storage import upload_group_icon
from app.models.user import User
from app.models.group import GroupMember
from app.ws.manager import manager
from app.schemas.group import UserPublicNested

router = APIRouter(prefix="/groups", tags=["groups"])


@router.get("", response_model=list[GroupResponse])
async def get_my_groups(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    groups = await group_service.get_user_groups(db=db, user_id=current_user.id)
    result = []
    for g in groups:
        count = await group_service.get_member_count(db=db, group_id=g.id)
        result.append(GroupResponse(
            id=g.id, name=g.name, description=g.description, icon_url=g.icon_url,
            owner_id=g.owner_id, is_public=g.is_public, invite_code=g.invite_code,
            created_at=g.created_at, member_count=count,
        ))
    return result


@router.post("", response_model=GroupResponse, status_code=201)
async def create_group(
    body: GroupCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.create_group(
        db=db, owner=current_user,
        name=body.name, description=body.description, is_public=body.is_public,
    )
    return GroupResponse(
        id=group.id, name=group.name, description=group.description,
        icon_url=group.icon_url, owner_id=group.owner_id, is_public=group.is_public,
        invite_code=group.invite_code, created_at=group.created_at, member_count=1,
    )


@router.get("/dm", response_model=list[GroupResponse])
async def get_my_dms(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    groups = await group_service.get_user_dms(db=db, user_id=current_user.id)
    result = []
    for g in groups:
        count = await group_service.get_member_count(db=db, group_id=g.id)
        # Resolve the other participant's name and avatar
        other_res = await db.execute(
            select(User)
            .join(GroupMember, User.id == GroupMember.user_id)
            .where(GroupMember.group_id == g.id, User.id != current_user.id)
        )
        other = other_res.scalar_one_or_none()
        name = (other.nickname or other.username) if other else g.name
        icon_url = other.avatar_url if other else g.icon_url
        result.append(GroupResponse(
            id=g.id, name=name, description=g.description, icon_url=icon_url,
            owner_id=g.owner_id, is_public=g.is_public, is_dm=g.is_dm,
            invite_code=None, created_at=g.created_at, member_count=count,
        ))
    return result


@router.post("/dm/{user_id}", response_model=GroupResponse)
async def start_dm(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_or_create_dm_group(db=db, user1_id=current_user.id, user2_id=user_id)
    count = await group_service.get_member_count(db=db, group_id=group.id)
    # Return the other user's name and avatar instead of generic 'DM'
    other_res = await db.execute(select(User).where(User.id == user_id))
    other = other_res.scalar_one_or_none()
    name = (other.nickname or other.username) if other else group.name
    icon_url = other.avatar_url if other else group.icon_url
    return GroupResponse(
        id=group.id, name=name, description=group.description,
        icon_url=icon_url, owner_id=group.owner_id, is_public=group.is_public,
        is_dm=group.is_dm, invite_code=None, created_at=group.created_at, member_count=count,
    )


@router.get("/{group_id}", response_model=GroupResponse)
async def get_group(
    group_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_group(db=db, group_id=group_id)
    count = await group_service.get_member_count(db=db, group_id=group_id)
    return GroupResponse(
        id=group.id, name=group.name, description=group.description,
        icon_url=group.icon_url, owner_id=group.owner_id, is_public=group.is_public,
        invite_code=group.invite_code if member.role in ("owner", "admin") else None,
        created_at=group.created_at, member_count=count,
    )


@router.patch("/{group_id}", response_model=GroupResponse)
async def update_group(
    group_id: uuid.UUID,
    body: GroupUpdate,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_group(db=db, group_id=group_id)
    updated = await group_service.update_group(
        db=db, group=group, member_role=member.role,
        name=body.name, description=body.description, is_public=body.is_public,
    )
    count = await group_service.get_member_count(db=db, group_id=group_id)
    return GroupResponse(
        id=updated.id, name=updated.name, description=updated.description,
        icon_url=updated.icon_url, owner_id=updated.owner_id, is_public=updated.is_public,
        invite_code=updated.invite_code, created_at=updated.created_at, member_count=count,
    )


@router.delete("/{group_id}", status_code=204)
async def delete_group(
    group_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_group(db=db, group_id=group_id)
    await group_service.delete_group(db=db, group=group, member_role=member.role)


@router.put("/{group_id}/icon", response_model=GroupResponse)
async def upload_group_icon_endpoint(
    group_id: uuid.UUID,
    file: UploadFile = File(...),
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(400, "Only JPEG, PNG, WebP images are allowed")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 5MB)")
    icon_url = upload_group_icon(data, group_id, file.content_type)
    group = await group_service.get_group(db=db, group_id=group_id)
    updated = await group_service.update_group(
        db=db, group=group, member_role=member.role, icon_url=icon_url,
    )
    count = await group_service.get_member_count(db=db, group_id=group_id)
    return GroupResponse(
        id=updated.id, name=updated.name, description=updated.description,
        icon_url=updated.icon_url, owner_id=updated.owner_id, is_public=updated.is_public,
        invite_code=updated.invite_code if member.role in ("owner", "admin") else None,
        created_at=updated.created_at, member_count=count,
    )


@router.post("/join", response_model=GroupResponse)
async def join_group(
    body: JoinGroupRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.join_group_by_code(db=db, user=current_user, invite_code=body.invite_code)
    count = await group_service.get_member_count(db=db, group_id=group.id)
    return GroupResponse(
        id=group.id, name=group.name, description=group.description,
        icon_url=group.icon_url, owner_id=group.owner_id, is_public=group.is_public,
        invite_code=None, created_at=group.created_at, member_count=count,
    )


@router.post("/{group_id}/invite", response_model=GroupMemberResponse, status_code=201)
async def invite_user(
    group_id: uuid.UUID,
    body: InviteUserRequest,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    group = await group_service.get_group(db=db, group_id=group_id)
    new_member = await group_service.invite_user(
        db=db, group=group, inviter_role=member.role, target_user_id=body.user_id,
    )
    # Reload with user
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.models.group import GroupMember as GM
    result = await db.execute(
        select(GM).options(selectinload(GM.user)).where(GM.id == new_member.id)
    )
    return result.scalar_one()


@router.get("/{group_id}/members", response_model=list[GroupMemberResponse])
async def get_members(
    group_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    members = await group_service.get_group_members(db=db, group_id=group_id)
    # Override each member's user.status with effective real-time status
    for m in members:
        m.user.status = manager.effective_status(str(m.user.id), m.user.status)
    return members


@router.patch("/{group_id}/members/{user_id}", response_model=GroupMemberResponse)
async def update_member_role(
    group_id: uuid.UUID,
    user_id: uuid.UUID,
    body: UpdateMemberRoleRequest,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    return await group_service.update_member_role(
        db=db, group_id=group_id, target_user_id=user_id,
        new_role=body.role, actor_role=member.role,
    )


@router.post("/{group_id}/leave", status_code=204)
async def leave_group(
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await group_service.leave_group(db=db, group_id=group_id, user_id=current_user.id)


@router.delete("/{group_id}/members/{user_id}", status_code=204)
async def kick_member(
    group_id: uuid.UUID,
    user_id: uuid.UUID,
    member: GroupMember = Depends(get_group_member),
    db: AsyncSession = Depends(get_db),
):
    await group_service.kick_member(
        db=db, group_id=group_id, target_user_id=user_id, actor_role=member.role,
    )
