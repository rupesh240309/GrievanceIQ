"""AI endpoints: complaint analysis, similarity detection, root causes, graph."""
from __future__ import annotations

import json
import time

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from ai.classifier import ENGINE_ID as CLASSIFIER_ENGINE, get_classifier
from ai.rootcause import build_root_causes, docs_from_complaints
from ai.similarity import ENGINE_ID as SIMILARITY_ENGINE, build_engine
from config import settings
from database import get_db
from deps import audit, get_current_user
from models import AIAnalysis, Complaint, SimilarityReview, User
from schemas import (
    AnalysisOut,
    AnalyzeRequest,
    RootCauseOut,
    SimilarityRequest,
    SimilarityResponse,
    ReviewRequest,
    MessageOut,
)

router = APIRouter(prefix="/ai", tags=["ai"])


def _similar_payload(engine, complaint_id: int, threshold: float, limit: int) -> list[dict]:
    out = []
    for doc, score in engine.nearest(complaint_id, limit=limit):
        if score < threshold:
            continue
        out.append(
            {
                "id": doc.id,
                "reference": doc.reference,
                "title": doc.title,
                "district": doc.district,
                "category": doc.category,
                "status": doc.status,
                "similarity": round(score, 4),
            }
        )
    return out


@router.post("/analyze", response_model=AnalysisOut)
def analyze(
    payload: AnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    started = time.perf_counter()
    classifier = get_classifier()

    reopen_count = 0
    age_days = 0
    complaint: Complaint | None = None
    if payload.complaint_id:
        complaint = db.query(Complaint).filter(Complaint.id == payload.complaint_id).first()
        if not complaint:
            raise HTTPException(status_code=404, detail="Complaint not found")
        reopen_count = complaint.reopen_count
        age_days = max(0, (int(time.time()) - int(complaint.complained_at.timestamp())) // 86400)

    result = classifier.analyse(
        title=payload.title or (complaint.title if complaint else None),
        text=payload.text,
        reopen_count=reopen_count,
        age_days=age_days,
    )

    # Similarity against the same district's live corpus when a district is known.
    district = payload.district or (complaint.district if complaint else None)
    query = db.query(Complaint)
    if district:
        query = query.filter(Complaint.district == district)
    corpus = query.all()
    similar: list[dict] = []
    if corpus:
        engine = build_engine(docs_from_complaints(corpus))
        probe_doc_id = corpus[0].id
        # Score the *incoming text* against every stored complaint directly.
        scored = []
        for doc in corpus:
            if complaint and doc.id == complaint.id:
                continue
            score = engine.score(f"{payload.title or ''}. {payload.text}", f"{doc.title}. {doc.description}")
            if score >= settings.similar_threshold:
                scored.append((doc, score))
        scored.sort(key=lambda item: item[1], reverse=True)
        similar = [
            {
                "id": doc.id,
                "reference": doc.reference,
                "title": doc.title,
                "district": doc.district,
                "category": doc.category,
                "status": doc.status,
                "similarity": round(float(score), 4),
            }
            for doc, score in scored[:5]
        ]

    if complaint is not None:
        db.add(
            AIAnalysis(
                complaint_id=complaint.id,
                predicted_category=result["predicted_category"],
                category_confidence=result["category_confidence"],
                suggested_department=result["suggested_department"],
                suggested_priority=result["suggested_priority"],
                priority_score=result["priority_score"],
                summary=result["summary"],
                keywords_json=json.dumps(result["keywords"]),
                similar_json=json.dumps(similar),
                engine=result["engine"],
            )
        )
        audit(
            db,
            action="ai.analyze",
            entity="complaint",
            entity_id=complaint.reference,
            detail=f"classified as {result['predicted_category']}",
            actor=user,
            request=request,
        )
        db.commit()

    elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
    payload = {**result, "similar_complaints": similar, "elapsed_ms": elapsed_ms}
    return AnalysisOut(**payload)


def _cluster_dicts(clusters):
    return [
        {
            "cluster_id": c.cluster_id,
            "size": c.size,
            "category": c.category,
            "district": c.district,
            "keywords": c.keywords,
            "max_similarity": c.max_similarity,
            "mean_similarity": c.mean_similarity,
            "reopened": c.reopened,
            "statuses": c.statuses,
            "member_ids": c.member_ids,
        }
        for c in clusters[:12]
    ]


def _similarity_payload(db: Session, payload: SimilarityRequest) -> SimilarityResponse:
    if payload.text_a or payload.text_b:
        if not (payload.text_a and payload.text_b):
            raise HTTPException(status_code=422, detail="Provide both text_a and text_b for a direct comparison")
        query = db.query(Complaint)
        if payload.district:
            query = query.filter(Complaint.district == payload.district)
        corpus = query.all()
        if not corpus:
            raise HTTPException(status_code=409, detail="No complaints available to compare against")
        engine = build_engine(docs_from_complaints(corpus))
        pairs = []
        for doc in corpus:
            score = engine.score(payload.text_a, f"{doc.title}. {doc.description}")
            if score >= settings.similar_threshold:
                pairs.append(
                    {
                        "complaint_a_id": 0,
                        "complaint_a_reference": "INPUT",
                        "complaint_a_title": "Free-text comparison",
                        "complaint_b_id": doc.id,
                        "complaint_b_reference": doc.reference,
                        "complaint_b_title": doc.title,
                        "similarity": round(float(score), 4),
                        "district": doc.district,
                        "category": doc.category,
                        "status_a": "-",
                        "status_b": doc.status,
                        "review_decision": None,
                    }
                )
        pairs.sort(key=lambda item: item["similarity"], reverse=True)
        return SimilarityResponse(
            pairs=pairs[: payload.limit],
            threshold=settings.similar_threshold,
            duplicate_threshold=settings.duplicate_threshold,
            clusters=[],
            engine=SIMILARITY_ENGINE,
        )

    complaints = db.query(Complaint).all()
    if not complaints:
        return SimilarityResponse(
            pairs=[],
            threshold=settings.similar_threshold,
            duplicate_threshold=settings.duplicate_threshold,
            clusters=[],
            engine=SIMILARITY_ENGINE,
        )

    engine = build_engine(docs_from_complaints(complaints))
    threshold = settings.similar_threshold
    pairs = engine.pairs(threshold, district=payload.district, limit=payload.limit or 40)
    clusters = engine.clusters(threshold)

    reviews = {
        tuple(sorted((r.complaint_a_id, r.complaint_b_id))): r.decision
        for r in db.query(SimilarityReview).all()
    }
    for pair in pairs:
        key = tuple(sorted((pair["complaint_a_id"], pair["complaint_b_id"])))
        pair["review_decision"] = reviews.get(key)

    return SimilarityResponse(
        pairs=pairs,
        threshold=threshold,
        duplicate_threshold=settings.duplicate_threshold,
        clusters=_cluster_dicts(clusters),
        engine=SIMILARITY_ENGINE,
    )


@router.post("/similarity", response_model=SimilarityResponse)
def similarity(
    payload: SimilarityRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _similarity_payload(db, payload)


@router.get("/similarity", response_model=SimilarityResponse)
def similarity_get(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    district: str | None = None,
    limit: int = Query(12, ge=1, le=50),
    complaint_id: int | None = None,
):
    return _similarity_payload(
        db, SimilarityRequest(district=district, limit=limit, complaint_id=complaint_id)
    )


@router.post("/similarity/review", response_model=MessageOut)
def review_pair(
    payload: ReviewRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    a, b = sorted((payload.complaint_a_id, payload.complaint_b_id))
    if a == b:
        raise HTTPException(status_code=422, detail="A complaint cannot be compared with itself")
    ids = {c.id for c in db.query(Complaint.id).filter(Complaint.id.in_([a, b])).all()}
    if len(ids) < 2:
        raise HTTPException(status_code=404, detail="One or both complaints no longer exist")

    existing = (
        db.query(SimilarityReview).filter(SimilarityReview.complaint_a_id == a, SimilarityReview.complaint_b_id == b).first()
    )
    if existing:
        existing.decision = payload.decision
        existing.note = payload.note
        existing.reviewer_id = user.id
        existing.similarity = payload.similarity
    else:
        db.add(
            SimilarityReview(
                complaint_a_id=a,
                complaint_b_id=b,
                similarity=payload.similarity,
                decision=payload.decision,
                reviewer_id=user.id,
                note=payload.note,
            )
        )
    audit(
        db,
        action="ai.similarity_review",
        entity="complaint_pair",
        entity_id=f"{a}-{b}",
        detail=payload.decision,
        actor=user,
        request=request,
    )
    db.commit()
    return MessageOut(message=f"Pair marked as {payload.decision}; human review recorded")


@router.get("/root-causes", response_model=list[RootCauseOut])
def root_causes(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    district: str | None = None,
    category: str | None = None,
    limit: int = Query(12, ge=1, le=40),
    min_support: int = Query(3, ge=2, le=10),
):
    query = db.query(Complaint)
    if district:
        query = query.filter(Complaint.district == district)
    if category:
        query = query.filter(Complaint.category == category)
    complaints = query.all()
    engine = build_engine(docs_from_complaints(complaints))
    clusters = engine.clusters(0.40)
    issues = build_root_causes(
        complaints, clusters, min_support=min_support, district=district, category=category
    )
    return [RootCauseOut(**issue) for issue in issues[:limit]]


@router.get("/root-cause/{issue_key}")
def root_cause_detail(
    issue_key: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    complaints = db.query(Complaint).all()
    engine = build_engine(docs_from_complaints(complaints))
    clusters = engine.clusters(0.40)
    issues = build_root_causes(complaints, clusters, min_support=2)
    for issue in issues:
        if issue["issue_key"] == issue_key:
            return issue
    raise HTTPException(status_code=404, detail="No recurring issue found for that key")


@router.get("/engine")
def engine_info(user: User = Depends(get_current_user)):
    classifier = get_classifier()
    return {
        "classifier": {
            "engine": CLASSIFIER_ENGINE,
            "training_examples": classifier.training_size,
            "categories": classifier.categories,
            "features": len(classifier.vectorizer.get_feature_names_out()),
            "ngram_range": "1-2",
        },
        "similarity": {
            "engine": SIMILARITY_ENGINE,
            "metric": "cosine similarity over TF-IDF vectors",
            "similar_threshold": settings.similar_threshold,
            "duplicate_threshold": settings.duplicate_threshold,
            "clustering": "connected components (union-find) over thresholded pairs",
        },
        "root_cause": {
            "method": "evidence aggregation + hypothesis selection",
            "note": "Correlations are labelled as hypotheses; nothing is presented as a confirmed cause.",
        },
        "disclaimer": "All AI output is decision support. Human review is required before duplicate merging or "
                      "any administrative action.",
    }
