"""Authentication: register, login, refresh (rotating), logout, profile."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, rate_limit_auth
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token, hash_password, hash_refresh_token, new_refresh_token,
    verify_password,
)
from app.models import NotificationSettings, RefreshToken, User
from app.schemas.schemas import (
    LoginRequest, LogoutRequest, PasswordChange, ProfileUpdate, RefreshRequest,
    RegisterRequest, TokenResponse, UserOut,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _issue_tokens(db: Session, user: User) -> TokenResponse:
    raw, token_hash, expires = new_refresh_token()
    db.add(RefreshToken(user_id=user.id, token_hash=token_hash, expires_at=expires))
    db.commit()
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=raw,
        expires_in=settings.access_token_expire_minutes * 60,
    )


def _authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user is None or not verify_password(password, user.hashed_password) or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Incorrect email or password.")
    return user


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(rate_limit_auth)], summary="Create an account")
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> User:
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                            detail="An account with this email already exists.")
    user = User(full_name=payload.full_name.strip(), email=email,
                hashed_password=hash_password(payload.password))
    db.add(user)
    db.flush()
    db.add(NotificationSettings(user_id=user.id))
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse,
             dependencies=[Depends(rate_limit_auth)], summary="Log in with email + password (JSON)")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return _issue_tokens(db, _authenticate(db, payload.email, payload.password))


@router.post("/token", response_model=TokenResponse, include_in_schema=False,
             dependencies=[Depends(rate_limit_auth)])
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)) -> TokenResponse:
    """OAuth2 form login used by the Swagger UI Authorize button."""
    return _issue_tokens(db, _authenticate(db, form.username, form.password))


@router.post("/refresh", response_model=TokenResponse, summary="Rotate a refresh token")
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> TokenResponse:
    row = db.scalar(select(RefreshToken).where(
        RefreshToken.token_hash == hash_refresh_token(payload.refresh_token)))
    now = datetime.now(timezone.utc)
    expires = row.expires_at.replace(tzinfo=timezone.utc) if row and row.expires_at.tzinfo is None else (row.expires_at if row else None)
    if row is None or row.revoked_at is not None or expires < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Invalid or expired refresh token.")
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is inactive.")
    row.revoked_at = now  # rotation: the old token can never be used again
    db.flush()
    return _issue_tokens(db, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Revoke a refresh token")
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> None:
    row = db.scalar(select(RefreshToken).where(
        RefreshToken.token_hash == hash_refresh_token(payload.refresh_token)))
    if row and row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        db.commit()


@router.get("/me", response_model=UserOut, summary="Current user profile")
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut, summary="Update name/email")
def update_me(payload: ProfileUpdate, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)) -> User:
    if payload.full_name:
        user.full_name = payload.full_name.strip()
    if payload.email and payload.email.lower() != user.email:
        if db.scalar(select(User).where(User.email == payload.email.lower())):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                                detail="An account with this email already exists.")
        user.email = payload.email.lower()
    db.commit()
    db.refresh(user)
    return user


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT, summary="Change password")
def change_password(payload: PasswordChange, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)) -> None:
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Current password is incorrect.")
    user.hashed_password = hash_password(payload.new_password)
    # Revoke every refresh token so other sessions must sign in again.
    for row in db.scalars(select(RefreshToken).where(
            RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))):
        row.revoked_at = datetime.now(timezone.utc)
    db.commit()
