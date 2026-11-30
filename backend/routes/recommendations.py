"""Preventive recommendation engine endpoints (generate, review, track)."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from ai.rootcause import build_recommendations, build_root_causes, docs_from_complaints
from ai.similarity import build_engine
from database import get_db
from deps import audit, get_current_user
from models import Complaint, Recommendation, User
from schemas import RecommendationCreate, RecommendationOut, RecommendationUpdate

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


def _to_out(record: Recommendation) -> RecommendationOut:
    try:
        evidence = json.loads(record.evidence_json or "[]")
    except json.JSONDecodeError:
        evidence = []
    return RecommendationOut(
        **{key: getattr(record, key) for key in (
            "id", "complaint_id", "district", "category", "issue_key", "title", "preventive_action",
            "department", "investigation_priority", "evidence_strength", "expected_outcome", "status",
            "review_note", "created_at", "updated_at",
        )},
        evidence=evidence,
    )


def generate_from_data(db: Session, *, district: str | None = None, category: str | None = None) -> list[Recommendation]:
    """Recompute issues from the live corpus and persist new recommendations."""
    query = db.query(Complaint)
    if district:
        query = query.filter(Complaint.district == district)
    if category:
        query = query.filter(Complaint.category == category)
    complaints = query.all()
    engine = build_engine(docs_from_complaints(complaints))
    clusters = engine.clusters(0.40)
    issues = build_root_causes(complaints, clusters, min_support=2, district=district, category=category)
    drafts = build_recommendations(issues)

    created: list[Recommendation] = []
    for draft in drafts:
        existing = (
            db.query(Recommendation)
            .filter(
                Recommendation.district == draft["district"],
                Recommendation.category == draft["category"],
                Recommendation.issue_key == draft["issue_key"],
            )
            .first()
        )
        if existing:
            # Refresh evidence but never overwrite a human decision.
            existing.evidence_json = json.dumps(draft["evidence"], default=str)
            existing.evidence_strength = draft["evidence_strength"]
            if existing.status == "Proposed":
                existing.title = draft["title"]
                existing.preventive_action = draft["preventive_action"]
                existing.expected_outcome = draft["expected_outcome"]
                existing.investigation_priority = draft["investigation_priority"]
            continue
        record = Recommendation(
            complaint_id=draft["complaint_id"],
            district=draft["district"],
            category=draft["category"],
            issue_key=draft["issue_key"],
            title=draft["title"],
            preventive_action=draft["preventive_action"],
            department=draft["department"],
            investigation_priority=draft["investigation_priority"],
            evidence_json=json.dumps(draft["evidence"], default=str),
            evidence_strength=draft["evidence_strength"],
            expected_outcome=draft["expected_outcome"],
            status="Proposed",
        )
        db.add(record)
        created.append(record)
    db.commit()
    for record in created:
        db.refresh(record)
    return created


@router.get("", response_model=list[RecommendationOut])
def list_recommendations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    status: str | None = None,
    district: str | None = None,
    ensure: bool = Query(True, description="Auto-generate missing recommendations from live data"),
):
    if ensure and db.query(Recommendation).count() == 0:
        generate_from_data(db)
    query = db.query(Recommendation)
    if status:
        query = query.filter(Recommendation.status == status)
    if district:
        query = query.filter(Recommendation.district == district)
    ordering = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    records = query.order_by(Recommendation.evidence_strength.desc()).all()
    records.sort(key=lambda r: (ordering.get(r.investigation_priority, 4), -r.evidence_strength))
    return [_to_out(record) for record in records]


@router.post("/generate", response_model=list[RecommendationOut])
def generate(
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    district: str | None = None,
    category: str | None = None,
):
    created = generate_from_data(db, district=district, category=category)
    audit(
        db,
        action="recommendation.generate",
        entity="recommendation",
        entity_id=f"created={len(created)}",
        actor=user,
        request=request,
    )
    db.commit()
    return [_to_out(record) for record in created]


@router.post("", response_model=RecommendationOut, status_code=201)
def create_recommendation(
    payload: RecommendationCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    complaint = db.query(Complaint).filter(Complaint.id == payload.complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    issue_key = f"{complaint.category.lower().replace(' ', '-')}::{(complaint.locality or 'district-wide').lower().replace(' ', '-')}"
    existing = (
        db.query(Recommendation)
        .filter(
            Recommendation.district == complaint.district,
            Recommendation.category == complaint.category,
            Recommendation.issue_key == issue_key,
        )
        .first()
    )
    if existing:
        return _to_out(existing)

    record = Recommendation(
        complaint_id=complaint.id,
        district=complaint.district,
        category=complaint.category,
        issue_key=issue_key,
        title=f"Prevent repeat {complaint.category.lower()} complaints — {complaint.locality or complaint.district}",
        preventive_action=payload.preventive_action
        or f"Investigate the recurring {complaint.category.lower()} issue in {complaint.locality or complaint.district}, "
        f"{complaint.district} and schedule a preventive works review.",
        department=complaint.department,
        investigation_priority=payload.investigation_priority or complaint.priority,
        evidence_json=json.dumps(
            [{"label": "Source complaint", "value": complaint.reference, "weight": "manual"}], default=str
        ),
        evidence_strength=0.5,
        expected_outcome=payload.expected_outcome or "Expected effect: reduced repeat complaints from this locality.",
        status="Proposed",
    )
    db.add(record)
    audit(db, action="recommendation.create", entity="recommendation", entity_id=complaint.reference, actor=user, request=request)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.patch("/{recommendation_id}", response_model=RecommendationOut)
def update_recommendation(
    recommendation_id: int,
    payload: RecommendationUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    record = db.query(Recommendation).filter(Recommendation.id == recommendation_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    record.status = payload.status
    record.review_note = payload.review_note
    record.owner_id = user.id
    audit(
        db,
        action="recommendation.review",
        entity="recommendation",
        entity_id=record.id,
        detail=payload.status,
        actor=user,
        request=request,
    )
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.get("/stats")
def stats(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    records = db.query(Recommendation).all()
    by_status: dict[str, int] = {}
    for record in records:
        by_status[record.status] = by_status.get(record.status, 0) + 1
    return {
        "total": len(records),
        "by_status": by_status,
        "accepted": by_status.get("Accepted", 0),
        "completed": by_status.get("Completed", 0),
        "proposed": by_status.get("Proposed", 0),
        "rejected": by_status.get("Rejected", 0),
        "avg_evidence_strength": round(sum(r.evidence_strength for r in records) / len(records), 3) if records else 0,
    }
