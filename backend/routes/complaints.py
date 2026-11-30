"""Complaint CRUD, history, notes and officer assignment."""
from __future__ import annotations

import json
import random
import string
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ai.classifier import get_classifier
from ai.corpus import DEPARTMENT_MAP
from database import get_db
from deps import audit, get_current_user
from models import AIAnalysis, Complaint, ComplaintHistory, ComplaintStatus, User, utcnow
from schemas import (
    ComplaintCreate,
    ComplaintDetail,
    ComplaintOut,
    ComplaintPage,
    ComplaintUpdate,
    HistoryOut,
    MessageOut,
)
from services.analytics import apply_filters

router = APIRouter(prefix="/complaints", tags=["complaints"])

OPEN_STATUSES = ["Open", "Under Review", "In Progress", "Reopened"]


def _reference(db: Session) -> str:
    for _ in range(12):
        ref = "GIQ-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=7))
        if not db.query(Complaint.id).filter(Complaint.reference == ref).first():
            return ref
    raise HTTPException(status_code=500, detail="Could not allocate a complaint reference")


def _get_or_404(db: Session, complaint_id: int) -> Complaint:
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return complaint


def _serialise_analysis(record: AIAnalysis) -> dict:
    return {
        "id": record.id,
        "predicted_category": record.predicted_category,
        "category_confidence": record.category_confidence,
        "suggested_department": record.suggested_department,
        "suggested_priority": record.suggested_priority,
        "priority_score": record.priority_score,
        "summary": record.summary,
        "keywords": json.loads(record.keywords_json or "[]"),
        "similar": json.loads(record.similar_json or "[]"),
        "engine": record.engine,
        "created_at": record.created_at.isoformat(),
    }


@router.get("", response_model=ComplaintPage)
def list_complaints(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    district: str | None = None,
    category: str | None = None,
    status_filter: str | None = Query(None, alias="status"),
    department: str | None = None,
    priority: str | None = None,
    search: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    sort: str = Query("recent", pattern="^(recent|oldest|priority|reopened)$"),
):
    query = apply_filters(
        db.query(Complaint),
        district=district,
        category=category,
        status=status_filter,
        department=department,
        priority=priority,
        search=search,
        date_from=date_from,
        date_to=date_to,
    )
    total = query.count()
    if sort == "recent":
        query = query.order_by(Complaint.complained_at.desc())
    elif sort == "oldest":
        query = query.order_by(Complaint.complained_at.asc())
    elif sort == "reopened":
        query = query.order_by(Complaint.reopen_count.desc(), Complaint.complained_at.desc())
    else:
        # Priority sort keeps Critical/High on top without a CASE expression.
        query = query.order_by(Complaint.priority.in_(["Critical"]).desc(), Complaint.complained_at.desc())

    items = query.offset((page - 1) * page_size).limit(page_size).all()
    pages = max(1, (total + page_size - 1) // page_size)
    return ComplaintPage(
        items=[ComplaintOut.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.post("", response_model=ComplaintOut, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    classifier = get_classifier()
    suggestion = classifier.analyse(title=payload.title, text=payload.description)

    department = payload.department or DEPARTMENT_MAP.get(payload.category, suggestion["suggested_department"])
    complaint = Complaint(
        reference=_reference(db),
        title=payload.title.strip(),
        description=payload.description.strip(),
        language=payload.language,
        category=payload.category,
        department=department,
        district=payload.district,
        locality=(payload.locality or "").strip() or None,
        status=payload.status,
        priority=payload.priority,
        complained_at=payload.complained_at or utcnow(),
        created_by_id=user.id,
        resolved_at=utcnow() if payload.status == "Resolved" else None,
    )
    db.add(complaint)
    db.flush()

    db.add(
        ComplaintHistory(
            complaint_id=complaint.id,
            action="created",
            to_status=complaint.status,
            note="Complaint registered through the GrievanceIQ console",
            actor_id=user.id,
            actor_name=user.full_name,
        )
    )
    db.add(
        AIAnalysis(
            complaint_id=complaint.id,
            predicted_category=suggestion["predicted_category"],
            category_confidence=suggestion["category_confidence"],
            suggested_department=suggestion["suggested_department"],
            suggested_priority=suggestion["suggested_priority"],
            priority_score=suggestion["priority_score"],
            summary=suggestion["summary"],
            keywords_json=json.dumps(suggestion["keywords"]),
            similar_json=json.dumps([]),
            engine=suggestion["engine"],
        )
    )
    audit(db, action="complaint.create", entity="complaint", entity_id=complaint.reference, actor=user, request=request)
    db.commit()
    db.refresh(complaint)
    return ComplaintOut.model_validate(complaint)


@router.get("/{complaint_id}", response_model=ComplaintDetail)
def get_complaint(complaint_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    complaint = _get_or_404(db, complaint_id)
    latest = (
        db.query(AIAnalysis)
        .filter(AIAnalysis.complaint_id == complaint.id)
        .order_by(AIAnalysis.created_at.desc())
        .first()
    )
    return ComplaintDetail(
        **ComplaintOut.model_validate(complaint).model_dump(),
        history=[HistoryOut.model_validate(h) for h in complaint.history],
        latest_analysis=_serialise_analysis(latest) if latest else None,
    )


@router.put("/{complaint_id}", response_model=ComplaintDetail)
def update_complaint(
    complaint_id: int,
    payload: ComplaintUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    complaint = _get_or_404(db, complaint_id)
    data = payload.model_dump(exclude_unset=True)
    note = data.pop("note", None)
    previous_status = complaint.status
    changed_fields: list[str] = []

    for field, value in data.items():
        if value is None:
            continue
        if getattr(complaint, field) != value:
            if field == "status":
                if value == "Reopened" and complaint.status != "Reopened":
                    complaint.reopen_count += 1
                if value == "Resolved":
                    complaint.resolved_at = utcnow()
                elif complaint.resolved_at is not None:
                    complaint.resolved_at = None
            setattr(complaint, field, value)
            changed_fields.append(field)

    if changed_fields:
        db.add(
            ComplaintHistory(
                complaint_id=complaint.id,
                action="updated",
                from_status=previous_status,
                to_status=complaint.status,
                note=note or "Updated: " + ", ".join(changed_fields),
                actor_id=user.id,
                actor_name=user.full_name,
            )
        )
    elif note:
        db.add(
            ComplaintHistory(
                complaint_id=complaint.id,
                action="note",
                from_status=previous_status,
                to_status=complaint.status,
                note=note,
                actor_id=user.id,
                actor_name=user.full_name,
            )
        )

    audit(
        db,
        action="complaint.update",
        entity="complaint",
        entity_id=complaint.reference,
        detail=", ".join(changed_fields) or "note",
        actor=user,
        request=request,
    )
    db.commit()
    db.refresh(complaint)
    latest = (
        db.query(AIAnalysis)
        .filter(AIAnalysis.complaint_id == complaint.id)
        .order_by(AIAnalysis.created_at.desc())
        .first()
    )
    return ComplaintDetail(
        **ComplaintOut.model_validate(complaint).model_dump(),
        history=[HistoryOut.model_validate(h) for h in complaint.history],
        latest_analysis=_serialise_analysis(latest) if latest else None,
    )


@router.post("/{complaint_id}/notes", response_model=ComplaintDetail)
def add_note(
    complaint_id: int,
    payload: dict,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    complaint = _get_or_404(db, complaint_id)
    note = (payload.get("note") or "").strip()
    if len(note) < 3:
        raise HTTPException(status_code=422, detail="Note must be at least 3 characters")
    db.add(
        ComplaintHistory(
            complaint_id=complaint.id,
            action="note",
            from_status=complaint.status,
            to_status=complaint.status,
            note=note,
            actor_id=user.id,
            actor_name=user.full_name,
        )
    )
    audit(db, action="complaint.note", entity="complaint", entity_id=complaint.reference, actor=user, request=request)
    db.commit()
    db.refresh(complaint)
    return ComplaintDetail(
        **ComplaintOut.model_validate(complaint).model_dump(),
        history=[HistoryOut.model_validate(h) for h in complaint.history],
    )


@router.delete("/{complaint_id}", response_model=MessageOut)
def delete_complaint(
    complaint_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    complaint = _get_or_404(db, complaint_id)
    # Authorization: administrators can delete anything; officers only their own
    # records, and only while the record is still in an open state.
    if not user.is_admin:
        if complaint.created_by_id != user.id:
            raise HTTPException(status_code=403, detail="Officers may only delete complaints they registered")
        if complaint.status == "Resolved":
            raise HTTPException(status_code=403, detail="Resolved complaints can only be removed by an administrator")

    reference = complaint.reference
    audit(db, action="complaint.delete", entity="complaint", entity_id=reference, actor=user, request=request)
    db.delete(complaint)
    db.commit()
    return MessageOut(message=f"Complaint {reference} deleted")


@router.get("/{complaint_id}/history", response_model=list[HistoryOut])
def complaint_history(complaint_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    complaint = _get_or_404(db, complaint_id)
    return [HistoryOut.model_validate(h) for h in complaint.history]


@router.get("/meta/options")
def meta_options(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    from models import COMPLAINT_CATEGORIES, DISTRICTS

    departments = [
        row[0] for row in db.query(Complaint.department).distinct().order_by(Complaint.department).all() if row[0]
    ]
    localities = sorted(
        {row[0] for row in db.query(Complaint.locality).distinct().all() if row[0]}
    )
    return {
        "categories": COMPLAINT_CATEGORIES,
        "districts": DISTRICTS,
        "statuses": [s.value for s in ComplaintStatus],
        "priorities": ["Low", "Medium", "High", "Critical"],
        "departments": sorted(set(departments) | set(DEPARTMENT_MAP.values())),
        "localities": localities,
        "open_statuses": OPEN_STATUSES,
        "total": db.query(func.count(Complaint.id)).scalar() or 0,
    }
