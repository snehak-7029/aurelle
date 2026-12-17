"""Domain-restricted AURELLE Style Assistant service with LLM integration and grounded fallback."""

import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import httpx

from database.db import get_connection

REFUSAL_MESSAGE = (
    "I'm AURELLE's Style Assistant. I can only help with fashion discovery, "
    "recommendations, capsule wardrobes and support related to this application."
)

# Keywords clearly signaling an AURELLE / fashion / app-support topic
IN_DOMAIN_KEYWORDS = {
    "aurelle", "fashion", "style", "outfit", "outfits", "wear", "wearing", "dress", "coat",
    "jacket", "blazer", "trousers", "pants", "denim", "jeans", "knit", "knitwear", "sweater",
    "poncho", "bag", "handbag", "accessory", "accessories", "outerwear", "tailoring",
    "minimalist", "capsule", "wardrobe", "recommend", "recommendation", "recommendations",
    "discover", "catalog", "catalogue", "collection", "category", "categories", "filter",
    "filters", "color", "colors", "colour", "colours", "occasion", "occasions", "season",
    "fabric", "wool", "cotton", "linen", "silk", "budget", "price", "prices", "affordable",
    "under", "wishlist", "favorite", "favorites", "favourite", "favourites", "like", "likes",
    "preference", "preferences", "account", "login", "log in", "register", "sign in", "signup",
    "sign up", "password", "support", "agent", "human", "help", "troubleshoot", "troubleshooting",
    "error", "bug", "workwear", "evening", "weekend", "travel", "studio", "luxury", "camel",
    "burgundy", "ivory", "oatmeal", "terracotta", "charcoal", "rosewood", "hi", "hello", "hey",
    "thanks", "thank you", "who are you", "what can you do", "how to use", "product", "products",
}

# Strong signals of off-topic requests (must be rejected when not anchored in AURELLE fashion/support)
OFF_TOPIC_PATTERNS = [
    r"\b(politic|politics|election|president|prime minister|parliament|senate|democrat|republican|vote)\b",
    r"\b(python|javascript|typescript|java|c\+\+|react|html|css|sql|algorithm|leetcode|debug code|write code|programming)\b",
    r"\b(homework|assignment|essay|thesis|calculus|algebra|geometry|integral|derivative|physics|chemistry|biology)\b",
    r"\b(bitcoin|crypto|ethereum|stock market|forex|trading)\b",
    r"\b(movie|netflix|cricket|football|soccer|nba|celebrity|gossip|song lyrics|recipe|cook)\b",
    r"\b(capital of|who invented|world war|history of|solar system|planet|quantum)\b",
]


def is_in_domain(message: str) -> bool:
    """Determine whether a user query belongs strictly to AURELLE fashion & app support."""
    lower = message.lower().strip()

    # Reject explicit off-topic patterns unless clearly tied to AURELLE app troubleshooting/fashion
    has_off_topic = any(re.search(pattern, lower) for pattern in OFF_TOPIC_PATTERNS)
    tokens = set(re.findall(r"[a-z]+", lower))
    has_fashion_signal = any(kw in lower for kw in IN_DOMAIN_KEYWORDS) or bool(
        tokens & {"coat", "dress", "bag", "shirt", "style", "outfit", "fashion", "capsule", "wishlist"}
    )

    if has_off_topic and not ("aurelle" in lower and ("error" in lower or "login" in lower or "support" in lower)):
        return False

    if has_fashion_signal:
        return True

    # Short polite openers or "how does this work"
    if re.search(r"^(hi|hello|hey|good morning|good evening|help|how do i use)\b", lower):
        return True

    return False


def _load_db_grounding(user_id: Optional[int]) -> Dict[str, Any]:
    """Load real products, taxonomy attributes, and user preferences from SQLite."""
    with get_connection() as conn:
        products = [
            dict(row)
            for row in conn.execute(
                """
                SELECT id, title, brand, category, color, style, occasion, season, fabric, price, in_stock, tag
                FROM products
                ORDER BY id ASC
                """
            ).fetchall()
        ]
        attr_rows = conn.execute(
            "SELECT attr_type, value FROM fashion_attributes ORDER BY attr_type, value"
        ).fetchall()
        attributes: Dict[str, List[str]] = {"category": [], "color": [], "style": [], "occasion": []}
        for row in attr_rows:
            attributes.setdefault(row["attr_type"], []).append(row["value"])

        prefs = None
        wishlist_count = 0
        if user_id:
            pref_row = conn.execute(
                "SELECT * FROM user_preferences WHERE user_id = ?",
                (user_id,),
            ).fetchone()
            if pref_row:
                prefs = {
                    "preferred_styles": json.loads(pref_row["preferred_styles"]),
                    "preferred_colors": json.loads(pref_row["preferred_colors"]),
                    "preferred_occasions": json.loads(pref_row["preferred_occasions"]),
                    "budget_min": pref_row["budget_min"],
                    "budget_max": pref_row["budget_max"],
                    "climate": pref_row["climate"],
                }
            wishlist_count = conn.execute(
                "SELECT COUNT(*) FROM wishlist_items WHERE user_id = ?",
                (user_id,),
            ).fetchone()[0]

    return {
        "products": products,
        "attributes": attributes,
        "preferences": prefs,
        "wishlist_count": wishlist_count,
    }


def _match_products_from_query(
    message: str,
    grounding: Dict[str, Any],
    history: Optional[List[Dict[str, str]]] = None,
) -> List[Dict[str, Any]]:
    """Find real database products matching keywords, refinements from recent turns, and budget."""
    recent_user_text = " ".join(
        h["content"] for h in (history or [])[-4:] if h.get("sender") == "user"
    )
    combined_query = f"{recent_user_text} {message}".strip()
    lower = combined_query.lower()
    current_lower = message.lower()
    products = grounding["products"]

    budget_match = re.search(
        r"(?:under|below|max|budget(?:\s+of)?)\s*(?:₹|rs\.?|inr|\$)?\s*(\d+(?:,\d+)*(?:\.\d+)?)",
        current_lower,
    ) or re.search(
        r"(?:under|below|max|budget(?:\s+of)?)\s*(?:₹|rs\.?|inr|\$)?\s*(\d+(?:,\d+)*(?:\.\d+)?)",
        lower,
    )
    max_budget = float(budget_match.group(1).replace(",", "")) if budget_match else None

    scored: List[Tuple[int, Dict[str, Any]]] = []
    for prod in products:
        if not prod["in_stock"]:
            continue
        if max_budget is not None and prod["price"] > max_budget:
            continue

        score = 0
        searchable = " ".join(
            [
                prod["title"],
                prod["brand"],
                prod["category"],
                prod["color"],
                prod["style"],
                prod["occasion"],
                prod["season"],
                prod["fabric"],
            ]
        ).lower()

        for word in re.findall(r"[a-z]+", lower):
            if len(word) >= 3 and word in searchable:
                score += 2

        if grounding.get("preferences"):
            p = grounding["preferences"]
            if prod["style"] in p["preferred_styles"]:
                score += 1
            if prod["color"] in p["preferred_colors"]:
                score += 1
            if prod["occasion"] in p["preferred_occasions"]:
                score += 1

        if score > 0 or max_budget is not None:
            scored.append((score, prod))

    scored.sort(key=lambda item: (-item[0], item[1]["price"]))
    return [item[1] for item in scored[:3]]


def _generate_fallback_reply(
    message: str,
    grounding: Dict[str, Any],
    user_id: Optional[int],
    history: Optional[List[Dict[str, str]]] = None,
) -> Tuple[str, List[int]]:
    """Produce a factual, DB-grounded response without inventing products or prices."""
    lower = message.lower()
    products = grounding["products"]
    attrs = grounding["attributes"]

    if re.search(r"^(hi|hello|hey|good morning|good evening)\b", lower) and len(lower.split()) <= 5:
        return (
            f"Welcome to AURELLE's Style Assistant. We currently curate {len(products)} pieces across "
            f"{', '.join(attrs['category'])}. Ask me about catalog discovery, budget outfit ideas, "
            f"capsule wardrobes, preferences, wishlist, or account support.",
            [],
        )

    if any(k in lower for k in ["human", "agent", "customer support", "support ticket", "talk to admin"]):
        return (
            "You can connect with a live AURELLE support specialist anytime. Click 'Request Human Support' "
            "below to transfer this conversation directly into our Real-Time Customer Support desk, or open "
            "the Support page from the navigation menu.",
            [],
        )

    if any(k in lower for k in ["login", "register", "account", "password", "sign in", "troubleshoot", "error"]):
        return (
            "For account and login support: use Sign In (/auth) to register a new account or access your "
            "profile. If your session expires, signing in again issues a fresh secure token. If you still "
            "experience an issue, click 'Request Human Support' to reach an administrator directly.",
            [],
        )

    if any(k in lower for k in ["category", "categories", "filter", "filters", "colors", "occasions", "styles"]):
        return (
            f"On AURELLE's Discover Fashion page (/discover), you can filter our {len(products)} curated "
            f"items by:\n"
            f"• Categories: {', '.join(attrs['category']) or 'None configured'}\n"
            f"• Colors: {', '.join(attrs['color']) or 'None configured'}\n"
            f"• Styles: {', '.join(attrs['style']) or 'None configured'}\n"
            f"• Occasions: {', '.join(attrs['occasion']) or 'None configured'}",
            [],
        )

    if any(k in lower for k in ["wishlist", "favorite", "favourite", "saved"]):
        if user_id:
            return (
                f"You currently have {grounding['wishlist_count']} item(s) saved in your AURELLE Wishlist "
                f"(/wishlist). Use the heart icon on any Discover piece to add or remove items.",
                [],
            )
        return (
            "Sign in at /auth to save pieces to your persistent AURELLE Wishlist (/wishlist) and promote "
            "favorites directly into your capsule wardrobe.",
            [],
        )

    if any(k in lower for k in ["preference", "preferences", "calibrate"]):
        if grounding.get("preferences"):
            p = grounding["preferences"]
            return (
                f"Your saved Style Preferences (/preferences) are set to styles: "
                f"{', '.join(p['preferred_styles']) or 'Any'}, colors: {', '.join(p['preferred_colors']) or 'Any'}, "
                f"occasions: {', '.join(p['preferred_occasions']) or 'Any'}, with a budget range of "
                f"₹{p['budget_min']:,.0f}–₹{p['budget_max']:,.0f}.",
                [],
            )
        return (
            "You can configure your preferred styles, colors, occasions, climate, and budget range on the "
            "Preferences page (/preferences) after signing in.",
            [],
        )

    if "capsule" in lower:
        core = products[:3]
        ids = [p["id"] for p in core]
        lines = "\n".join(f"• {p['title']} ({p['category']}, ₹{p['price']:,.0f})" for p in core)
        return (
            f"AURELLE's Capsule Wardrobe (/capsule) focuses on high-pairing timeless pieces. From our live "
            f"catalog, a versatile foundation includes:\n{lines}",
            ids,
        )

    matched = _match_products_from_query(message, grounding, history)
    if matched:
        ids = [p["id"] for p in matched]
        lines = "\n".join(
            f"• {p['title']} by {p['brand']} — {p['category']} · {p['color']} · ₹{p['price']:,.0f}"
            for p in matched
        )
        return (
            f"Based on our current AURELLE catalog, here are the matching in-stock pieces:\n{lines}\n"
            f"You can inspect full textile details or save them on Discover Fashion (/discover).",
            ids,
        )

    if "budget" in lower or "under" in lower or "price" in lower:
        prices = [p["price"] for p in products if p["in_stock"]]
        if prices:
            return (
                f"Our in-stock AURELLE pieces currently range from ₹{min(prices):,.0f} to ₹{max(prices):,.0f}. "
                f"Tell me your target budget (for example, 'outfit under ₹7,500') and I will list matching items.",
                [],
            )

    return (
        f"I can help you navigate AURELLE's {len(products)} live catalog items across "
        f"{', '.join(attrs['category'])}, configure your Preferences (/preferences), build a Capsule "
        f"Wardrobe (/capsule), check your Wishlist (/wishlist), or connect you with Human Support.",
        [],
    )


async def _call_llm_api(
    message: str, history: List[Dict[str, str]], grounding: Dict[str, Any]
) -> Optional[str]:
    """Call an OpenAI-compatible LLM endpoint with strict system prompt and DB grounding."""
    api_key = os.getenv("LLM_API_KEY", "").strip()
    if not api_key:
        return None

    base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.getenv("LLM_MODEL", "gpt-4o-mini")

    catalog_summary = [
        {
            "id": p["id"],
            "title": p["title"],
            "brand": p["brand"],
            "category": p["category"],
            "color": p["color"],
            "style": p["style"],
            "occasion": p["occasion"],
            "price": p["price"],
            "in_stock": bool(p["in_stock"]),
        }
        for p in grounding["products"]
    ]

    system_prompt = (
        "You are AURELLE's Style Assistant for the AURELLE AI Fashion Intelligence web application.\n"
        "STRICT DOMAIN RULES:\n"
        "1. ONLY answer questions about how to use AURELLE, fashion discovery, categories/filters, "
        "user preferences, recommendations, wishlist, capsule wardrobes, budget outfit suggestions from "
        "the provided catalog, account/login support, and application troubleshooting.\n"
        f"2. If the user asks ANYTHING outside that scope (politics, coding, math, homework, general trivia, "
        f"entertainment, etc.), respond with EXACTLY this sentence and nothing else:\n{REFUSAL_MESSAGE}\n"
        "3. Ground every product mention, price, and category strictly in the JSON catalog below. "
        "Never invent products, prices, discounts, or features.\n\n"
        f"LIVE DATABASE ATTRIBUTES: {json.dumps(grounding['attributes'])}\n"
        f"LIVE DATABASE PRODUCTS: {json.dumps(catalog_summary)}\n"
        f"USER PREFERENCES: {json.dumps(grounding.get('preferences'))}"
    )

    messages = [{"role": "system", "content": system_prompt}]
    for item in history[-8:]:
        role = "user" if item["sender"] == "user" else "assistant"
        messages.append({"role": role, "content": item["content"]})
    messages.append({"role": "user", "content": message})

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": 0.3,
                    "max_tokens": 350,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()
    except Exception:
        return None


async def process_chat_message(
    user_id: Optional[int],
    session_key: str,
    conversation_id: Optional[int],
    user_message: str,
) -> Dict[str, Any]:
    """Process a user chatbot message, enforce domain boundaries, and persist in SQLite."""
    with get_connection() as conn:
        if conversation_id is not None:
            conv = conn.execute(
                "SELECT * FROM chat_conversations WHERE id = ?",
                (conversation_id,),
            ).fetchone()
            if not conv:
                raise ValueError("Conversation not found.")
            if user_id and conv["user_id"] and conv["user_id"] != user_id:
                raise PermissionError("You do not have access to this conversation.")
            if not user_id and conv["session_key"] != session_key:
                raise PermissionError("You do not have access to this conversation.")
        else:
            title = user_message[:55] + ("..." if len(user_message) > 55 else "")
            cur = conn.execute(
                """
                INSERT INTO chat_conversations (user_id, session_key, title)
                VALUES (?, ?, ?)
                """,
                (user_id, session_key, title),
            )
            conversation_id = cur.lastrowid

        conn.execute(
            """
            INSERT INTO chat_messages (conversation_id, sender, content, mode)
            VALUES (?, 'user', ?, 'user')
            """,
            (conversation_id, user_message),
        )

        history_rows = conn.execute(
            """
            SELECT sender, content
            FROM chat_messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,),
        ).fetchall()
        history = [dict(r) for r in history_rows[:-1]]
        conn.commit()

    grounding = _load_db_grounding(user_id)
    grounding_ids: List[int] = []

    if not is_in_domain(user_message):
        reply_text = REFUSAL_MESSAGE
        mode = "guardrail"
    else:
        llm_reply = await _call_llm_api(user_message, history, grounding)
        if llm_reply:
            reply_text = llm_reply
            mode = "llm"
            matched = _match_products_from_query(user_message, grounding, history)
            grounding_ids = [p["id"] for p in matched]
        else:
            reply_text, grounding_ids = _generate_fallback_reply(user_message, grounding, user_id, history)
            mode = "fallback"

    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO chat_messages (conversation_id, sender, content, grounding_product_ids, mode)
            VALUES (?, 'assistant', ?, ?, ?)
            """,
            (conversation_id, reply_text, json.dumps(grounding_ids), mode),
        )
        msg_id = cur.lastrowid
        conn.execute(
            "UPDATE chat_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (conversation_id,),
        )
        if grounding_ids:
            conn.execute(
                """
                INSERT INTO recommendation_logs (user_id, query_context, recommended_product_ids, source)
                VALUES (?, ?, ?, 'chatbot')
                """,
                (user_id, user_message[:180], json.dumps(grounding_ids)),
            )
        conn.commit()
        saved_msg = dict(
            conn.execute("SELECT * FROM chat_messages WHERE id = ?", (msg_id,)).fetchone()
        )

    saved_msg["grounding_product_ids"] = json.loads(saved_msg["grounding_product_ids"])
    return {
        "conversation_id": conversation_id,
        "reply": saved_msg,
        "grounding_products": [p for p in grounding["products"] if p["id"] in grounding_ids],
    }
