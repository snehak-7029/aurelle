"""Pydantic schemas for AURELLE authentication, catalog, admin, chatbot, and support."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    stage: str
    database_connected: bool
    database_engine: str
    timestamp_utc: str


class ModuleStatus(BaseModel):
    name: str
    route_prefix: str
    status: str
    description: str


class SystemOverviewResponse(BaseModel):
    platform: str
    stage: str
    modules: List[ModuleStatus]


# --- Authentication & Users ---

class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return cleaned

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UserProfile(BaseModel):
    id: int
    full_name: str
    email: str
    role: Literal["user", "admin"]
    is_active: bool
    must_change_password: bool = False
    created_at: str
    last_login_at: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfile


class UserPreferencesPayload(BaseModel):
    preferred_styles: List[str] = Field(default_factory=list)
    preferred_colors: List[str] = Field(default_factory=list)
    preferred_occasions: List[str] = Field(default_factory=list)
    budget_min: float = Field(default=1500, ge=0, le=500000)
    budget_max: float = Field(default=15000, ge=100, le=1000000)
    climate: str = Field(default="All-Season", max_length=60)


class UserStatusUpdate(BaseModel):
    is_active: bool


# --- Products & Attributes ---

class ProductCreate(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    brand: str = Field(min_length=2, max_length=80)
    category: str = Field(min_length=2, max_length=60)
    color: str = Field(min_length=2, max_length=60)
    style: str = Field(min_length=2, max_length=60)
    occasion: str = Field(min_length=2, max_length=60)
    season: str = Field(default="All-Season", max_length=60)
    fabric: str = Field(default="", max_length=120)
    price: float = Field(gt=0, le=1000000)
    image_url: str = Field(min_length=8, max_length=600)
    tag: str = Field(default="Editorial Pick", max_length=50)
    description: str = Field(default="", max_length=800)
    in_stock: bool = True


class ProductUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=140)
    brand: Optional[str] = Field(default=None, min_length=2, max_length=80)
    category: Optional[str] = Field(default=None, min_length=2, max_length=60)
    color: Optional[str] = Field(default=None, min_length=2, max_length=60)
    style: Optional[str] = Field(default=None, min_length=2, max_length=60)
    occasion: Optional[str] = Field(default=None, min_length=2, max_length=60)
    season: Optional[str] = Field(default=None, max_length=60)
    fabric: Optional[str] = Field(default=None, max_length=120)
    price: Optional[float] = Field(default=None, gt=0, le=1000000)
    image_url: Optional[str] = Field(default=None, min_length=8, max_length=600)
    tag: Optional[str] = Field(default=None, max_length=50)
    description: Optional[str] = Field(default=None, max_length=800)
    in_stock: Optional[bool] = None


class AttributeCreate(BaseModel):
    attr_type: Literal["category", "color", "style", "occasion"]
    value: str = Field(min_length=2, max_length=60)

    @field_validator("value")
    @classmethod
    def clean_value(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Attribute value must be at least 2 characters.")
        return cleaned


# --- AI Chatbot ---

class ChatMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    conversation_id: Optional[int] = None
    session_key: str = Field(default="default-guest", min_length=2, max_length=100)

    @field_validator("message")
    @classmethod
    def clean_message(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class ChatMessageOut(BaseModel):
    id: int
    conversation_id: int
    sender: Literal["user", "assistant", "system"]
    content: str
    grounding_product_ids: List[int] = Field(default_factory=list)
    mode: str
    created_at: str


# --- Real-Time Customer Support ---

class SupportCreateRequest(BaseModel):
    subject: str = Field(default="AURELLE Style & Account Support", min_length=2, max_length=140)
    initial_message: str = Field(min_length=1, max_length=2000)
    source_chat_id: Optional[int] = None

    @field_validator("initial_message", "subject")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class EscalateChatRequest(BaseModel):
    chat_conversation_id: int
    subject: str = Field(default="Transferred from AURELLE Style Assistant", min_length=2, max_length=140)


class SupportMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def strip_content(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Support message cannot be empty.")
        return cleaned


class SupportTicketAdminUpdate(BaseModel):
    status: Optional[Literal["Open", "In Progress", "Resolved"]] = None
    assigned_admin_id: Optional[int] = None


class AdminDashboardMetrics(BaseModel):
    total_users: int
    active_users: int
    total_products: int
    total_recommendations: int
    total_chatbot_conversations: int
    total_chatbot_interactions: int
    active_support_conversations: int
    total_likes: int
    total_wishlist_items: int
    online_admins: int
    attribute_counts: Dict[str, int]
    most_popular_categories: List[Dict[str, Any]] = Field(default_factory=list)
    most_liked_products: List[Dict[str, Any]] = Field(default_factory=list)
    recent_user_activity: List[Dict[str, Any]] = Field(default_factory=list)
