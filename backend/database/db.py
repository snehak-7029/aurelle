"""SQLite database schema, initialization, and connection helpers for AURELLE."""

import os
from pathlib import Path
import sqlite3

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "database" / "fashion.db"


def get_db_path() -> Path:
    """Resolve the configured SQLite database file path."""
    env_path = os.getenv("SQLITE_DB_PATH")
    if not env_path:
        return DEFAULT_DB_PATH
    candidate = Path(env_path)
    if candidate.is_absolute():
        return candidate
    return (BASE_DIR / candidate).resolve()


def get_connection() -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys and row dictionary access enabled."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_database() -> None:
    """Initialize all persistent SQLite tables for AURELLE."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS system_metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
                is_active INTEGER NOT NULL DEFAULT 1,
                must_change_password INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                last_login_at TEXT
            );

            CREATE TABLE IF NOT EXISTS user_preferences (
                user_id INTEGER PRIMARY KEY,
                preferred_styles TEXT NOT NULL DEFAULT '[]',
                preferred_colors TEXT NOT NULL DEFAULT '[]',
                preferred_occasions TEXT NOT NULL DEFAULT '[]',
                budget_min REAL NOT NULL DEFAULT 1500,
                budget_max REAL NOT NULL DEFAULT 15000,
                climate TEXT NOT NULL DEFAULT 'All-Season',
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS fashion_attributes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                attr_type TEXT NOT NULL CHECK (attr_type IN ('category', 'color', 'style', 'occasion')),
                value TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (attr_type, value)
            );

            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                brand TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                style TEXT NOT NULL,
                occasion TEXT NOT NULL,
                season TEXT NOT NULL DEFAULT 'All-Season',
                fabric TEXT NOT NULL DEFAULT '',
                price REAL NOT NULL,
                image_url TEXT NOT NULL,
                tag TEXT NOT NULL DEFAULT 'Editorial Pick',
                description TEXT NOT NULL DEFAULT '',
                in_stock INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS wishlist_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (user_id, product_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS product_likes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (user_id, product_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS recommendation_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                query_context TEXT NOT NULL,
                recommended_product_ids TEXT NOT NULL DEFAULT '[]',
                source TEXT NOT NULL DEFAULT 'catalog',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS chat_conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                session_key TEXT NOT NULL,
                title TEXT NOT NULL DEFAULT 'AURELLE Style Session',
                escalated_support_id INTEGER,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant', 'system')),
                content TEXT NOT NULL,
                grounding_product_ids TEXT NOT NULL DEFAULT '[]',
                mode TEXT NOT NULL DEFAULT 'fallback',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS support_conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                assigned_admin_id INTEGER,
                subject TEXT NOT NULL DEFAULT 'Style & Account Support',
                status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
                source_chat_id INTEGER,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (assigned_admin_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS support_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                sender_id INTEGER NOT NULL,
                sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'admin', 'system')),
                content TEXT NOT NULL,
                delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'delivered', 'read')),
                read_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE,
                FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS saved_capsules (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                occasion TEXT NOT NULL DEFAULT 'All',
                season TEXT NOT NULL DEFAULT 'All-Season',
                budget_max REAL NOT NULL DEFAULT 15000,
                product_ids TEXT NOT NULL DEFAULT '[]',
                outfits_json TEXT NOT NULL DEFAULT '[]',
                cohesion_score REAL NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )
        conn.execute(
            """
            INSERT INTO system_metadata (key, value)
            VALUES ('schema_stage', 'stage2_admin_support_v1')
            ON CONFLICT(key) DO UPDATE SET value = excluded.value,
                                           updated_at = CURRENT_TIMESTAMP
            """
        )
        conn.commit()


def check_database_connection() -> bool:
    """Verify SQLite responds cleanly to a lightweight query."""
    try:
        with get_connection() as conn:
            cursor = conn.execute("SELECT 1")
            row = cursor.fetchone()
            return row is not None and row[0] == 1
    except sqlite3.Error:
        return False
