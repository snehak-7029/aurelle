"""SQLAlchemy ORM models and session factory for AURELLE SQLite database."""

from contextlib import contextmanager
from typing import Iterator

from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from database.db import get_db_path


class Base(DeclarativeBase):
    """Base SQLAlchemy declarative class."""


class UserORM(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(160), nullable=False, unique=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="user")
    is_active = Column(Integer, nullable=False, default=1)
    must_change_password = Column(Integer, nullable=False, default=0)
    created_at = Column(String(64), nullable=False)
    last_login_at = Column(String(64), nullable=True)


class ProductORM(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(140), nullable=False)
    brand = Column(String(80), nullable=False)
    category = Column(String(60), nullable=False)
    color = Column(String(60), nullable=False)
    style = Column(String(60), nullable=False)
    occasion = Column(String(60), nullable=False)
    season = Column(String(60), nullable=False, default="All-Season")
    fabric = Column(String(120), nullable=False, default="")
    price = Column(Float, nullable=False)
    image_url = Column(String(600), nullable=False)
    tag = Column(String(50), nullable=False, default="Editorial Pick")
    description = Column(Text, nullable=False, default="")
    in_stock = Column(Integer, nullable=False, default=1)
    created_at = Column(String(64), nullable=False)
    updated_at = Column(String(64), nullable=False)


class SavedCapsuleORM(Base):
    __tablename__ = "saved_capsules"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(140), nullable=False)
    occasion = Column(String(60), nullable=False, default="All")
    season = Column(String(60), nullable=False, default="All-Season")
    budget_max = Column(Float, nullable=False, default=15000)
    product_ids = Column(Text, nullable=False, default="[]")
    outfits_json = Column(Text, nullable=False, default="[]")
    cohesion_score = Column(Float, nullable=False, default=0.0)
    created_at = Column(String(64), nullable=False)


class RecommendationLogORM(Base):
    __tablename__ = "recommendation_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    query_context = Column(Text, nullable=False)
    recommended_product_ids = Column(Text, nullable=False, default="[]")
    source = Column(String(40), nullable=False, default="catalog")
    created_at = Column(String(64), nullable=False)


@contextmanager
def get_orm_session() -> Iterator[Session]:
    """Yield a SQLAlchemy ORM session bound to the current SQLITE_DB_PATH."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()
