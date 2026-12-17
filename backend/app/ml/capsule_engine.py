"""Scikit-learn ML recommendation and Capsule Wardrobe optimization engine."""

from itertools import combinations
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

NEUTRAL_TONES = {"camel", "charcoal", "ivory", "oatmeal", "black", "white", "beige"}


def _build_feature_corpus(df: pd.DataFrame) -> List[str]:
    return (
        df["category"].fillna("")
        + " "
        + df["style"].fillna("")
        + " "
        + df["color"].fillna("")
        + " "
        + df["occasion"].fillna("")
        + " "
        + df["season"].fillna("")
        + " "
        + df["fabric"].fillna("")
        + " "
        + df["description"].fillna("")
    ).tolist()


def recommend_products_ml(
    products: List[Dict[str, Any]],
    preferences: Optional[Dict[str, Any]] = None,
    occasion: Optional[str] = None,
    max_price: Optional[float] = None,
    top_n: int = 4,
) -> List[Dict[str, Any]]:
    """Rank in-stock fashion products using TF-IDF cosine similarity + user preference signals."""
    in_stock = [p for p in products if p.get("in_stock", True)]
    if not in_stock:
        return []

    df = pd.DataFrame(in_stock)
    corpus = _build_feature_corpus(df)

    query_parts: List[str] = []
    if occasion and occasion.lower() != "all":
        query_parts.append(occasion)
    if preferences:
        query_parts.extend(preferences.get("styles", []))
        query_parts.extend(preferences.get("colors", []))
        query_parts.extend(preferences.get("occasions", []))
    if not query_parts:
        query_parts = ["Quiet Luxury", "Minimalist", "All-Season"]

    vectorizer = TfidfVectorizer(stop_words="english")
    tfidf_matrix = vectorizer.fit_transform(corpus + [" ".join(query_parts)])
    item_vecs = tfidf_matrix[:-1]
    query_vec = tfidf_matrix[-1:]
    sim_scores = cosine_similarity(item_vecs, query_vec).flatten()

    budget_min = preferences.get("budget_min", 0) if preferences else 0
    budget_max = max_price if max_price is not None else (
        preferences.get("budget_max", 100000) if preferences else 100000
    )

    ranked = []
    for idx, prod in enumerate(in_stock):
        score = float(sim_scores[idx]) * 70.0 + 25.0
        if budget_min <= prod["price"] <= budget_max:
            score += 12.0
        elif prod["price"] > budget_max:
            score -= 18.0
        if occasion and prod["occasion"].lower() == occasion.lower():
            score += 10.0
        score = max(15.0, min(99.0, score))

        enriched = dict(prod)
        enriched["match_score"] = round(score, 1)
        ranked.append((score, enriched))

    ranked.sort(key=lambda pair: (-pair[0], -pair[1].get("likes_count", 0), pair[1]["price"]))
    return [pair[1] for pair in ranked[:top_n]]


def generate_capsule_wardrobe(
    products: List[Dict[str, Any]],
    preferences: Optional[Dict[str, Any]] = None,
    occasion: Optional[str] = None,
    season: Optional[str] = None,
    budget_max: Optional[float] = None,
    capsule_size: int = 5,
) -> Dict[str, Any]:
    """Select a cohesive capsule wardrobe and generate scored outfit combinations."""
    candidates = [p for p in products if p.get("in_stock", True)]
    if budget_max is not None:
        affordable = [p for p in candidates if p["price"] <= budget_max]
        if len(affordable) >= 3:
            candidates = affordable

    if not candidates:
        return {"items": [], "outfits": [], "cohesion_score": 0.0, "total_price": 0.0}

    df = pd.DataFrame(candidates)
    corpus = _build_feature_corpus(df)
    vectorizer = TfidfVectorizer(stop_words="english")
    tfidf_matrix = vectorizer.fit_transform(corpus)
    pair_sim = cosine_similarity(tfidf_matrix)

    # Score each piece by style/occasion fit + pairwise compatibility with other pieces
    pref_styles = set(preferences.get("styles", [])) if preferences else set()
    pref_colors = set(preferences.get("colors", [])) if preferences else set()

    item_scores = []
    for idx, prod in enumerate(candidates):
        base = float(np.mean(pair_sim[idx])) * 60.0
        if occasion and occasion.lower() != "all" and prod["occasion"].lower() == occasion.lower():
            base += 20.0
        if season and season.lower() != "all-season" and season.lower() in prod["season"].lower():
            base += 12.0
        if prod["style"] in pref_styles:
            base += 10.0
        if prod["color"] in pref_colors or prod["color"].lower() in NEUTRAL_TONES:
            base += 8.0
        item_scores.append((base, idx, prod))

    # Pick diverse categories first to maximize outfit combinations
    item_scores.sort(key=lambda x: -x[0])
    selected: List[Dict[str, Any]] = []
    selected_indices: List[int] = []
    seen_categories = set()

    for _, idx, prod in item_scores:
        if prod["category"] not in seen_categories:
            selected.append(prod)
            selected_indices.append(idx)
            seen_categories.add(prod["category"])
            if len(selected) >= capsule_size:
                break

    for _, idx, prod in item_scores:
        if len(selected) >= capsule_size:
            break
        if prod["id"] not in {s["id"] for s in selected}:
            selected.append(prod)
            selected_indices.append(idx)

    # Compute overall capsule cohesion score (0-100%)
    if len(selected_indices) > 1:
        sub_matrix = pair_sim[np.ix_(selected_indices, selected_indices)]
        upper_vals = sub_matrix[np.triu_indices(len(selected_indices), k=1)]
        cohesion = float(np.mean(upper_vals)) * 55.0 + 42.0
    else:
        cohesion = 85.0
    cohesion = round(min(98.0, max(62.0, cohesion)), 1)

    # Generate 2-to-3 piece outfit combinations across different categories
    outfits = []
    idx_lookup = {prod["id"]: orig_idx for _, orig_idx, prod in item_scores}

    for combo in combinations(selected, min(3, len(selected))):
        cats = [c["category"] for c in combo]
        if len(set(cats)) < len(cats):
            continue
        combo_indices = [idx_lookup[c["id"]] for c in combo]
        sub = pair_sim[np.ix_(combo_indices, combo_indices)]
        vals = sub[np.triu_indices(len(combo_indices), k=1)]
        compat = round(min(99.0, max(68.0, float(np.mean(vals)) * 55.0 + 45.0)), 1)
        outfits.append(
            {
                "name": f"{combo[0]['occasion']} Edit",
                "compatibility_score": compat,
                "items": [
                    {
                        "id": c["id"],
                        "title": c["title"],
                        "category": c["category"],
                        "color": c["color"],
                        "price": c["price"],
                        "image_url": c["image_url"],
                    }
                    for c in combo
                ],
                "total_price": round(sum(c["price"] for c in combo), 2),
            }
        )

    outfits.sort(key=lambda o: -o["compatibility_score"])
    return {
        "items": selected,
        "outfits": outfits[:4],
        "cohesion_score": cohesion,
        "total_price": round(sum(s["price"] for s in selected), 2),
    }
