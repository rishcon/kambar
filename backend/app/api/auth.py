from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse, RefreshRequest,
    AccessTokenResponse, ForgotPasswordRequest, ResetPasswordRequest, VerifyEmailRequest,
)
from app.schemas.user import UserPrivate
from app.services import auth as auth_service
from app.models.user import User

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserPrivate, status_code=201)
async def register(body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.register_user(
        db=db,
        username=body.username,
        email=body.email,
        nickname=body.nickname,
        password=body.password,
    )
    return user


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    access_token, refresh_token = await auth_service.login_user(
        db=db,
        email=body.email,
        password=body.password,
    )
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    access_token, new_refresh = await auth_service.refresh_access_token(
        db=db,
        raw_refresh_token=body.refresh_token,
    )
    return TokenResponse(access_token=access_token, refresh_token=new_refresh)


@router.post("/logout", status_code=204)
async def logout(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    await auth_service.logout_user(db=db, raw_refresh_token=body.refresh_token)


@router.post("/verify-email", status_code=204)
async def verify_email(
    body: VerifyEmailRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await auth_service.verify_email(db=db, code=body.code, user_id=current_user.id)


@router.post("/forgot-password", status_code=204)
async def forgot_password(body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    # We don't reveal whether the email exists
    await auth_service.request_password_reset(db=db, email=body.email)


@router.post("/reset-password", status_code=204)
async def reset_password(body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    await auth_service.reset_password(
        db=db,
        token=body.token,
        new_password=body.new_password,
    )
