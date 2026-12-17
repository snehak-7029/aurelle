"""Authentication routes for User registration/login and dedicated Admin login."""

from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_admin,
    verify_password,
)
from app.models.schemas import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    UserProfile,
)
from database.db import get_connection
from database.seed import DEMO_ADMIN_PASSWORD

router = APIRouter()


def _to_profile(row: Dict[str, Any]) -> UserProfile:
    return UserProfile(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        role=row["role"],
        is_active=bool(row["is_active"]),
        must_change_password=bool(row.get("must_change_password", 0)),
        created_at=row["created_at"],
        last_login_at=row.get("last_login_at"),
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register_user(payload: RegisterRequest) -> AuthResponse:
    """Register a standard customer account with bcrypt password hashing."""
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?",
            (payload.email,),
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

        pw_hash = hash_password(payload.password)
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, role, is_active, must_change_password)
            VALUES (?, ?, ?, 'user', 1, 0)
            """,
            (payload.full_name, payload.email, pw_hash),
        )
        user_id = cur.lastrowid
        conn.execute(
            "INSERT OR IGNORE INTO user_preferences (user_id) VALUES (?)",
            (user_id,),
        )
        conn.execute(
            "UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
            (user_id,),
        )
        conn.commit()
        user_row = dict(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())

    token, expires_in = create_access_token(user_row["id"], user_row["email"], user_row["role"])
    return AuthResponse(access_token=token, expires_in=expires_in, user=_to_profile(user_row))


@router.post("/login", response_model=AuthResponse)
async def login_user(payload: LoginRequest) -> AuthResponse:
    """Authenticate a standard user account."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (payload.email,)).fetchone()
        if not row or not verify_password(payload.password, row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        if not row["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is currently deactivated. Contact support.",
            )
        conn.execute(
            "UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
            (row["id"],),
        )
        conn.commit()
        updated = dict(conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone())

    token, expires_in = create_access_token(updated["id"], updated["email"], updated["role"])
    return AuthResponse(access_token=token, expires_in=expires_in, user=_to_profile(updated))


@router.post("/admin/login", response_model=AuthResponse)
async def login_admin(payload: LoginRequest) -> AuthResponse:
    """Separate secure Admin login enforcing administrator role."""
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (payload.email,)).fetchone()
        if not row or not verify_password(payload.password, row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid administrator credentials.",
            )
        if row["role"] != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Administrator role is required.",
            )
        if not row["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator account is disabled.",
            )
        conn.execute(
            "UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
            (row["id"],),
        )
        conn.commit()
        updated = dict(conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone())

    token, expires_in = create_access_token(updated["id"], updated["email"], updated["role"])
    return AuthResponse(access_token=token, expires_in=expires_in, user=_to_profile(updated))


@router.get("/me", response_model=UserProfile)
async def read_current_profile(current_user: Dict[str, Any] = Depends(get_current_user)) -> UserProfile:
    """Return the currently authenticated user's profile."""
    return _to_profile(current_user)


@router.post("/logout")
async def logout_session(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, str]:
    """Acknowledge client session termination."""
    return {"status": "logged_out", "email": current_user["email"]}


@router.post("/admin/change-password")
async def change_admin_password(
    payload: ChangePasswordRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Allow an authenticated administrator to rotate away from the demo password."""
    if payload.new_password == DEMO_ADMIN_PASSWORD:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from the development demo password.",
        )

    with get_connection() as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (admin_user["id"],)).fetchone()
        if not row or not verify_password(payload.current_password, row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect.",
            )
        new_hash = hash_password(payload.new_password)
        conn.execute(
            """
            UPDATE users
            SET password_hash = ?, must_change_password = 0
            WHERE id = ?
            """,
            (new_hash, admin_user["id"]),
        )
        conn.commit()

    return {"status": "password_updated", "must_change_password": False}
