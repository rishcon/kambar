import uuid
import secrets
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.models.group import Group, GroupMember
from app.models.user import User
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError
from app.core.permissions import has_permission, can_manage_members, can_manage_group


async def create_group(
    db: AsyncSession,
    owner: User,
    name: str,
    description: str | None,
    is_public: bool,
) -> Group:
    from app.models.room import Room

    invite_code = secrets.token_urlsafe(8)[:10]
    group = Group(
        name=name,
        description=description,
        owner_id=owner.id,
        is_public=is_public,
        invite_code=invite_code,
    )
    db.add(group)
    await db.flush()

    # Owner becomes a member with owner role
    member = GroupMember(group_id=group.id, user_id=owner.id, role="owner")
    db.add(member)

    # Create default channels
    db.add(Room(group_id=group.id, name="общий", type="text", is_private=False, position=0))
    db.add(Room(group_id=group.id, name="объявления", type="announcement", is_private=False, position=1))
    db.add(Room(group_id=group.id, name="голосовой", type="voice", is_private=False, position=2))

    await db.commit()
    await db.refresh(group)
    return group


async def get_group(db: AsyncSession, group_id: uuid.UUID) -> Group:
    result = await db.execute(
        select(Group).where(Group.id == group_id)
    )
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError("Group not found")
    return group


async def get_user_groups(db: AsyncSession, user_id: uuid.UUID) -> list[Group]:
    result = await db.execute(
        select(Group)
        .join(GroupMember, Group.id == GroupMember.group_id)
        .where(GroupMember.user_id == user_id, Group.is_dm == False)
        .order_by(GroupMember.joined_at)
    )
    return list(result.scalars().all())


async def get_user_dms(db: AsyncSession, user_id: uuid.UUID) -> list[Group]:
    dm_ids = (
        select(Group.id)
        .join(GroupMember, Group.id == GroupMember.group_id)
        .where(GroupMember.user_id == user_id, Group.is_dm == True)
    )
    result = await db.execute(
        select(Group)
        .where(Group.id.in_(dm_ids))
        .order_by(Group.created_at.desc())
    )
    return list(result.scalars().all())


async def update_group(
    db: AsyncSession,
    group: Group,
    member_role: str,
    name: str | None = None,
    description: str | None = None,
    is_public: bool | None = None,
    icon_url: str | None = None,
) -> Group:
    if not can_manage_group(member_role):
        raise ForbiddenError("Only owner can update group settings")
    if name is not None:
        group.name = name
    if description is not None:
        group.description = description
    if is_public is not None:
        group.is_public = is_public
    if icon_url is not None:
        group.icon_url = icon_url
    await db.commit()
    await db.refresh(group)
    return group


async def delete_group(db: AsyncSession, group: Group, member_role: str) -> None:
    if not can_manage_group(member_role):
        raise ForbiddenError("Only owner can delete the group")
    await db.delete(group)
    await db.commit()


async def join_group_by_code(db: AsyncSession, user: User, invite_code: str) -> Group:
    result = await db.execute(select(Group).where(Group.invite_code == invite_code))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError("Invalid invite code")

    existing = await db.execute(
        select(GroupMember).where(GroupMember.group_id == group.id, GroupMember.user_id == user.id)
    )
    if existing.scalar_one_or_none():
        raise ConflictError("Already a member")

    member = GroupMember(group_id=group.id, user_id=user.id, role="member")
    db.add(member)
    await db.commit()
    return group


async def invite_user(
    db: AsyncSession,
    group: Group,
    inviter_role: str,
    target_user_id: uuid.UUID,
) -> GroupMember:
    if not has_permission(inviter_role, "moderator"):
        raise ForbiddenError("You don't have permission to invite users")

    existing = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.user_id == target_user_id,
        )
    )
    if existing.scalar_one_or_none():
        raise ConflictError("User is already a member")

    member = GroupMember(group_id=group.id, user_id=target_user_id, role="member")
    db.add(member)
    await db.commit()
    await db.refresh(member)
    return member


async def get_group_members(db: AsyncSession, group_id: uuid.UUID) -> list[GroupMember]:
    result = await db.execute(
        select(GroupMember)
        .options(selectinload(GroupMember.user))
        .where(GroupMember.group_id == group_id)
        .order_by(GroupMember.joined_at)
    )
    return list(result.scalars().all())


async def update_member_role(
    db: AsyncSession,
    group_id: uuid.UUID,
    target_user_id: uuid.UUID,
    new_role: str,
    actor_role: str,
) -> GroupMember:
    if not can_manage_members(actor_role):
        raise ForbiddenError("Insufficient permissions to manage roles")

    result = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == target_user_id,
        )
    )
    member = result.scalar_one_or_none()
    if not member:
        raise NotFoundError("Member not found")
    if member.role == "owner":
        raise ForbiddenError("Cannot change owner's role")

    member.role = new_role
    await db.commit()
    await db.refresh(member)
    return member


async def kick_member(
    db: AsyncSession,
    group_id: uuid.UUID,
    target_user_id: uuid.UUID,
    actor_role: str,
) -> None:
    if not can_manage_members(actor_role):
        raise ForbiddenError("Insufficient permissions")

    result = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == target_user_id,
        )
    )
    member = result.scalar_one_or_none()
    if not member:
        raise NotFoundError("Member not found")
    if member.role == "owner":
        raise ForbiddenError("Cannot remove owner from group")

    await db.delete(member)
    await db.commit()


async def leave_group(db: AsyncSession, group_id: uuid.UUID, user_id: uuid.UUID) -> None:
    result = await db.execute(
        select(GroupMember).where(GroupMember.group_id == group_id, GroupMember.user_id == user_id)
    )
    member = result.scalar_one_or_none()
    if not member:
        raise NotFoundError("You are not a member of this group")
    if member.role == "owner":
        raise ForbiddenError("Owner cannot leave. Transfer ownership or delete the group.")
    await db.delete(member)
    await db.commit()


async def get_member_count(db: AsyncSession, group_id: uuid.UUID) -> int:
    result = await db.execute(
        select(func.count()).where(GroupMember.group_id == group_id)
    )
    return result.scalar_one()


async def get_or_create_dm_group(db: AsyncSession, user1_id: uuid.UUID, user2_id: uuid.UUID) -> Group:
    from app.models.room import Room

    # Look for existing DM group where both users are members
    # This query finds groups that are IS_DM and have exactly these two users
    stmt = (
        select(Group)
        .join(GroupMember, Group.id == GroupMember.group_id)
        .where(Group.is_dm == True)
        .where(GroupMember.user_id.in_([user1_id, user2_id]))
        .group_by(Group.id)
        .having(func.count(GroupMember.user_id) == 2)
    )
    result = await db.execute(stmt)
    group = result.scalar_one_or_none()
    
    if group:
        return group

    # Create new DM group
    group = Group(
        name="DM",
        is_dm=True,
        is_public=False,
        owner_id=user1_id,
    )
    db.add(group)
    await db.flush()

    # Add both users as members
    db.add(GroupMember(group_id=group.id, user_id=user1_id, role="owner"))
    db.add(GroupMember(group_id=group.id, user_id=user2_id, role="member"))

    # Create a single DM text room
    db.add(Room(group_id=group.id, name="чат", type="text", is_private=False, position=0))

    await db.commit()
    await db.refresh(group)
    return group
