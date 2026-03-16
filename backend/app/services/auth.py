import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User, RefreshToken, EmailVerification, PasswordReset
from app.core.security import (
    hash_password, verify_password, create_access_token,
    create_refresh_token, hash_token, generate_verification_code
)
from app.core.exceptions import UnauthorizedError, ConflictError, NotFoundError
from app.config import settings
from app.redis import get_redis


async def register_user(
    db: AsyncSession,
    username: str,
    email: str,
    nickname: str,
    password: str,
) -> User:
    # Check conflicts
    existing = await db.execute(
        select(User).where((User.username == username) | (User.email == email))
    )
    if existing.scalar_one_or_none():
        raise ConflictError("Username or email already taken")

    user = User(
        username=username,
        email=email,
        nickname=nickname,
        password_hash=hash_password(password),
    )
    db.add(user)
    await db.flush()

    # Create email verification
    code = generate_verification_code()
    verification = EmailVerification(
        user_id=user.id,
        code=hash_token(code),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
    )
    db.add(verification)
    await db.commit()
    await db.refresh(user)
    return user


async def login_user(
    db: AsyncSession,
    email: str,
    password: str,
    redis=None,
) -> tuple[str, str]:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(password, user.password_hash):
        raise UnauthorizedError("Invalid email or password")

    if not user.is_active:
        raise UnauthorizedError("Account is disabled")

    access_token = create_access_token(subject=str(user.id))
    raw_refresh, hashed_refresh = create_refresh_token()

    token = RefreshToken(
        user_id=user.id,
        token_hash=hashed_refresh,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(token)
    await db.commit()

    return access_token, raw_refresh


async def refresh_access_token(db: AsyncSession, raw_refresh_token: str) -> str:
    token_hash = hash_token(raw_refresh_token)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked == False,
            RefreshToken.expires_at > datetime.now(timezone.utc),
        )
    )
    token_record = result.scalar_one_or_none()
    if not token_record:
        raise UnauthorizedError("Invalid or expired refresh token")

    # Rotate: revoke old token
    token_record.revoked = True
    db.add(token_record)

    # Issue new refresh token
    raw_new, hashed_new = create_refresh_token()
    new_token = RefreshToken(
        user_id=token_record.user_id,
        token_hash=hashed_new,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_token)
    await db.commit()

    access_token = create_access_token(subject=str(token_record.user_id))
    return access_token, raw_new


async def logout_user(db: AsyncSession, raw_refresh_token: str) -> None:
    token_hash = hash_token(raw_refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    token_record = result.scalar_one_or_none()
    if token_record:
        token_record.revoked = True
        await db.commit()


async def verify_email(db: AsyncSession, code: str, user_id: uuid.UUID) -> None:
    code_hash = hash_token(code)
    result = await db.execute(
        select(EmailVerification).where(
            EmailVerification.user_id == user_id,
            EmailVerification.code == code_hash,
            EmailVerification.used == False,
            EmailVerification.expires_at > datetime.now(timezone.utc),
        )
    )
    verification = result.scalar_one_or_none()
    if not verification:
        raise NotFoundError("Invalid or expired verification code")

    verification.used = True
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one()
    user.is_email_verified = True
    await db.commit()


async def request_password_reset(db: AsyncSession, email: str) -> str | None:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        return None  # Don't reveal whether email exists

    raw_token = generate_verification_code()
    token_hash = hash_token(raw_token)

    reset = PasswordReset(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db.add(reset)
    await db.commit()
    return raw_token


async def reset_password(db: AsyncSession, token: str, new_password: str) -> None:
    token_hash = hash_token(token)
    result = await db.execute(
        select(PasswordReset).where(
            PasswordReset.token_hash == token_hash,
            PasswordReset.used == False,
            PasswordReset.expires_at > datetime.now(timezone.utc),
        )
    )
    reset = result.scalar_one_or_none()
    if not reset:
        raise NotFoundError("Invalid or expired reset token")

    reset.used = True
    user_result = await db.execute(select(User).where(User.id == reset.user_id))
    user = user_result.scalar_one()
    user.password_hash = hash_password(new_password)
    await db.commit()
