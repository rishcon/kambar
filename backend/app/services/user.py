import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func

from app.models.user import User
from app.core.exceptions import NotFoundError, ConflictError
from app.core.security import hash_password, verify_password


async def get_user_by_id(db: AsyncSession, user_id: uuid.UUID) -> User:
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise NotFoundError("User not found")
    return user


async def get_user_by_username(db: AsyncSession, username: str) -> User:
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise NotFoundError("User not found")
    return user


async def search_users(
    db: AsyncSession,
    query: str,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[User], int]:
    query_lower = query.lower().strip()
    stmt = select(User).where(
        User.is_active == True,
        or_(
            User.username.ilike(f"%{query_lower}%"),
            User.nickname.ilike(f"%{query_lower}%"),
        ),
    )
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_result = await db.execute(count_stmt)
    total = total_result.scalar_one()

    stmt = stmt.limit(limit).offset(offset)
    result = await db.execute(stmt)
    users = result.scalars().all()
    return list(users), total


async def update_user_profile(
    db: AsyncSession,
    user: User,
    nickname: str | None = None,
    bio: str | None = None,
    status: str | None = None,
) -> User:
    if nickname is not None:
        user.nickname = nickname
    if bio is not None:
        user.bio = bio
    if status is not None:
        user.status = status
    await db.commit()
    await db.refresh(user)
    return user


async def update_avatar(db: AsyncSession, user: User, avatar_url: str) -> User:
    user.avatar_url = avatar_url
    await db.commit()
    await db.refresh(user)
    return user


async def change_password(
    db: AsyncSession,
    user: User,
    current_password: str,
    new_password: str,
) -> None:
    if not verify_password(current_password, user.password_hash):
        from app.core.exceptions import UnauthorizedError
        raise UnauthorizedError("Current password is incorrect")
    user.password_hash = hash_password(new_password)
    await db.commit()
