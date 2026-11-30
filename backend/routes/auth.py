"""Authentication routes: register, login, profile, demo bootstrap."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from deps import audit, get_current_user
from models import User, UserRole, utcnow
from schemas import LoginRequest, RegisterRequest, TokenResponse, UserOut
from security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    if not settings.allow_self_registration:
        raise HTTPException(status_code=403, detail="Self-registration is disabled. Contact an administrator.")

    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    # Bootstrap rule: the very first account becomes the administrator.
    is_first_user = db.query(User).count() == 0
    role = UserRole.administrator.value if is_first_user else payload.role
    if payload.role == UserRole.administrator.value and not is_first_user:
        raise HTTPException(
            status_code=403,
            detail="Administrator accounts can only be created by an existing administrator",
        )

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role=role,
        department=payload.department,
        last_login_at=utcnow(),
    )
    db.add(user)
    audit(db, action="user.register", entity="user", entity_id=payload.email, actor=user, request=request)
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(user.email, user.role, {"uid": user.id, "name": user.full_name})
    return TokenResponse(access_token=token, expires_in=expires_in, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        audit(
            db,
            action="auth.login_failed",
            entity="user",
            entity_id=payload.email,
            detail="Invalid credentials",
            request=request,
        )
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    user.last_login_at = utcnow()
    audit(db, action="auth.login", entity="user", entity_id=user.email, actor=user, request=request)
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(user.email, user.role, {"uid": user.id, "name": user.full_name})
    return TokenResponse(access_token=token, expires_in=expires_in, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.get("/demo-accounts")
def demo_accounts():
    """Expose seeded demo credentials only while demo mode is enabled.

    This lets the hackathon build be explored without hunting through the README.
    """
    if not settings.demo_mode:
        return {"enabled": False, "accounts": []}
    return {
        "enabled": True,
        "accounts": [
            {
                "role": "administrator",
                "email": settings.seed_admin_email,
                "password": settings.seed_admin_password,
                "name": "District Grievance Administrator",
            },
            {
                "role": "officer",
                "email": settings.seed_officer_email,
                "password": settings.seed_officer_password,
                "name": "Ward Officer (Bhopal)",
            },
        ],
        "note": "Synthetic demonstration credentials. Rotate before any real deployment.",
    }
