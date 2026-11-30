"""Repeat-complaint detection: TF-IDF + cosine similarity + graph clustering.

Pipeline:
1. Build a TF-IDF matrix over all complaint text (title + description).
2. Cosine-similarity search for each complaint's nearest neighbours.
3. Keep pairs above the similarity threshold, cluster them with a union-find
   pass so a "recurring pattern" is a connected component, not a lone pair.
4. Return clustered groups with centroid keywords so the UI can show what the
   recurring issue actually is.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import normalize

from ai.text import extract_keywords, vector_text

ENGINE_ID = "tfidf-cosine-unionfind-v1"


@dataclass
class ComplaintDoc:
    id: int
    reference: str
    title: str
    description: str
    district: str
    category: str
    status: str
    locality: str | None = None
    reopened: int = 0
    department: str = ""


@dataclass
class Cluster:
    cluster_id: str
    member_ids: list[int] = field(default_factory=list)
    size: int = 0
    category: str = ""
    district: str = ""
    keywords: list[str] = field(default_factory=list)
    max_similarity: float = 0.0
    mean_similarity: float = 0.0
    reopened: int = 0
    statuses: list[str] = field(default_factory=list)


class _UnionFind:
    def __init__(self, size: int) -> None:
        self.parent = list(range(size))
        self.rank = [0] * size

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1


class SimilarityEngine:
    """Wraps the fitted TF-IDF space for a set of complaints."""

    def __init__(self, docs: list[ComplaintDoc]) -> None:
        self.docs = docs
        self.index: dict[int, int] = {doc.id: i for i, doc in enumerate(docs)}
        if not docs:
            self.vectorizer = TfidfVectorizer()
            self.matrix = None
            return
        texts = [vector_text(f"{doc.title}. {doc.description}") for doc in docs]
        self.vectorizer = TfidfVectorizer(
            analyzer="word",
            ngram_range=(1, 2),
            min_df=1,
            sublinear_tf=True,
            token_pattern=r"(?u)\b[\w\u0900-\u097F][\w\u0900-\u097F\-']+\b",
        )
        self.matrix = normalize(self.vectorizer.fit_transform(texts))

    # ------------------------------------------------------------------
    def score(self, text_a: str, text_b: str) -> float:
        vec = self.vectorizer.transform([vector_text(text_a), vector_text(text_b)])
        return float(cosine_similarity(vec[0:1], vec[1:2])[0][0])

    def nearest(self, complaint_id: int, limit: int = 8) -> list[tuple[ComplaintDoc, float]]:
        if self.matrix is None or complaint_id not in self.index:
            return []
        row = self.index[complaint_id]
        sims = cosine_similarity(self.matrix[row : row + 1], self.matrix).ravel()
        order = np.argsort(-sims)
        out: list[tuple[ComplaintDoc, float]] = []
        for idx in order:
            doc = self.docs[int(idx)]
            if doc.id == complaint_id:
                continue
            out.append((doc, float(sims[int(idx)])))
            if len(out) >= limit:
                break
        return out

    def pairs(self, threshold: float, *, district: str | None = None, limit: int = 40) -> list[dict]:
        if self.matrix is None:
            return []
        sims = cosine_similarity(self.matrix)
        results: list[dict] = []
        n = len(self.docs)
        for i in range(n):
            for j in range(i + 1, n):
                value = float(sims[i][j])
                if value < threshold:
                    continue
                a, b = self.docs[i], self.docs[j]
                if district and a.district != district and b.district != district:
                    continue
                results.append(
                    {
                        "complaint_a_id": a.id,
                        "complaint_a_reference": a.reference,
                        "complaint_a_title": a.title,
                        "complaint_b_id": b.id,
                        "complaint_b_reference": b.reference,
                        "complaint_b_title": b.title,
                        "similarity": round(value, 4),
                        "district": a.district if a.district == b.district else f"{a.district} / {b.district}",
                        "category": a.category,
                        "status_a": a.status,
                        "status_b": b.status,
                    }
                )
        results.sort(key=lambda item: item["similarity"], reverse=True)
        return results[:limit]

    def clusters(self, threshold: float) -> list[Cluster]:
        if self.matrix is None:
            return []
        sims = cosine_similarity(self.matrix)
        n = len(self.docs)
        uf = _UnionFind(n)
        pair_scores: dict[tuple[int, int], float] = {}
        for i in range(n):
            for j in range(i + 1, n):
                value = float(sims[i][j])
                if value >= threshold:
                    uf.union(i, j)
                    pair_scores[(i, j)] = value

        groups: dict[int, list[int]] = {}
        for i in range(n):
            groups.setdefault(uf.find(i), []).append(i)

        clusters: list[Cluster] = []
        for root, members in groups.items():
            if len(members) < 2:
                continue
            member_docs = [self.docs[i] for i in members]
            cats = {d.category for d in member_docs}
            categories = {d.category: sum(1 for x in member_docs if x.category == d.category) for d in member_docs}
            top_category = max(categories.items(), key=lambda kv: kv[1])[0]
            districts = {d.district: sum(1 for x in member_docs if x.district == d.district) for d in member_docs}
            top_district = max(districts.items(), key=lambda kv: kv[1])[0]
            inner = [s for (i, j), s in pair_scores.items() if i in members and j in members]
            cluster = Cluster(
                cluster_id=f"C{len(clusters) + 1:02d}",
                member_ids=[d.id for d in member_docs],
                size=len(member_docs),
                category=top_category if len(cats) <= 1 else (top_category + " (mixed)"),
                district=top_district,
                keywords=extract_keywords(" ".join(f"{d.title} {d.description}" for d in member_docs), top_k=6),
                max_similarity=round(max(inner) if inner else 0.0, 4),
                mean_similarity=round(float(np.mean(inner)) if inner else 0.0, 4),
                reopened=sum(d.reopened for d in member_docs),
                statuses=sorted({d.status for d in member_docs}),
            )
            clusters.append(cluster)

        clusters.sort(key=lambda c: (c.size, c.max_similarity), reverse=True)
        for index, cluster in enumerate(clusters, start=1):
            cluster.cluster_id = f"C{index:02d}"
        return clusters


def build_engine(docs: list[ComplaintDoc]) -> SimilarityEngine:
    return SimilarityEngine(docs)
