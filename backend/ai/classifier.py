"""Supervised complaint classifier (TF-IDF + centroid / softmax over similarity).

The model is fitted at process start on the curated bilingual corpus in
``ai.corpus``. Prediction is a real computation: TF-IDF vectors are compared to
per-category centroid vectors, converted to a probability distribution with a
temperature-scaled softmax. No hard-coded keyword if/else branches.
"""
from __future__ import annotations

import math
import threading

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize

from ai.corpus import (
    CATEGORY_BASE_PRIORITY,
    DEPARTMENT_MAP,
    URGENCY_TERMS,
    all_categories,
    training_texts,
)
from ai.text import detect_language, extract_keywords, normalise, summarise, tokenize, vector_text

ENGINE_ID = "tfidf-centroid-v1"


class ComplaintClassifier:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.vectorizer = TfidfVectorizer(
            analyzer="word",
            ngram_range=(1, 2),
            min_df=1,
            sublinear_tf=True,
            token_pattern=r"(?u)\b[\w\u0900-\u097F][\w\u0900-\u097F\-']+\b",
        )
        texts, labels = training_texts()
        self.categories = all_categories()
        self._matrix = self.vectorizer.fit_transform([vector_text(t) for t in texts])
        self._matrix = normalize(self._matrix)
        self._labels = labels

        self.centroids: dict[str, np.ndarray] = {}
        for category in self.categories:
            idx = [i for i, label in enumerate(labels) if label == category]
            centroid = np.asarray(self._matrix[idx].mean(axis=0))
            self.centroids[category] = np.asarray(normalize(centroid)).ravel()
        self.training_size = len(labels)

    # ------------------------------------------------------------------
    def category_scores(self, text: str) -> dict[str, float]:
        vec = normalize(self.vectorizer.transform([vector_text(text)]))
        vec_dense = np.asarray(vec.todense()).ravel()
        return {cat: float(np.dot(vec_dense, centroid)) for cat, centroid in self.centroids.items()}

    def predict(self, text: str) -> tuple[str, float, dict[str, float]]:
        scores = self.category_scores(text)
        # Temperature-scaled softmax over cosine similarities -> confidence.
        temperature = 0.18
        top = max(scores.values())
        exps = {cat: math.exp((score - top) / temperature) for cat, score in scores.items()}
        total = sum(exps.values()) or 1.0
        probs = {cat: round(value / total, 4) for cat, value in exps.items()}
        best = max(probs.items(), key=lambda item: item[1])
        return best[0], best[1], dict(sorted(probs.items(), key=lambda item: item[1], reverse=True))

    def priority(self, text: str, category: str, *, reopen_count: int = 0, age_days: int = 0) -> tuple[str, float, list[str]]:
        tokens = tokenize(text)
        lowered = " " + normalise(text).lower() + " "
        hits: list[tuple[str, float]] = []
        for term, weight in URGENCY_TERMS.items():
            if term.isascii():
                if f" {term} " in lowered or term in tokens:
                    hits.append((term, weight))
            elif term in lowered:
                hits.append((term, weight))

        score = CATEGORY_BASE_PRIORITY.get(category, 1.0)
        reasons: list[str] = [f"Category baseline for {category}: {score:.1f}"]

        if hits:
            bonus = sum(weight for _, weight in sorted(hits, key=lambda h: h[1], reverse=True)[:3])
            score += min(bonus, 3.2)
            reasons.append(
                "Escalation language detected: " + ", ".join(term for term, _ in hits[:3])
            )
        if reopen_count:
            score += min(reopen_count * 0.55, 1.65)
            reasons.append(f"Issue reopened {reopen_count} time(s) previously")
        if age_days >= 14:
            score += min(age_days / 30.0, 1.2)
            reasons.append(f"Open for {age_days} days without resolution")

        score = round(max(0.5, min(score, 6.5)), 2)
        if score >= 4.4:
            level = "Critical"
        elif score >= 3.1:
            level = "High"
        elif score >= 1.9:
            level = "Medium"
        else:
            level = "Low"
        return level, score, reasons

    def analyse(self, *, title: str | None, text: str, reopen_count: int = 0, age_days: int = 0) -> dict:
        combined = f"{title or ''}. {text}".strip()
        category, confidence, scores = self.predict(combined)
        priority, priority_score, reasons = self.priority(
            combined, category, reopen_count=reopen_count, age_days=age_days
        )
        return {
            "predicted_category": category,
            "category_confidence": round(confidence, 4),
            "category_scores": scores,
            "suggested_department": DEPARTMENT_MAP[category],
            "suggested_priority": priority,
            "priority_score": priority_score,
            "priority_reasons": reasons,
            "summary": summarise(text),
            "keywords": extract_keywords(combined, top_k=8),
            "language_detected": detect_language(text),
            "engine": ENGINE_ID,
        }


classifier: ComplaintClassifier | None = None


def get_classifier() -> ComplaintClassifier:
    global classifier
    if classifier is None:
        with _INIT_LOCK:
            if classifier is None:
                classifier = ComplaintClassifier()
    return classifier


_INIT_LOCK = threading.Lock()
