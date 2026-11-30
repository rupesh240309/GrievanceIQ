"""Analytics endpoints. Every number is computed from the live database."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ai.rootcause import build_root_causes, docs_from_complaints
from ai.similarity import build_engine
from database import get_db
from deps import get_current_user
from models import Complaint, DISTRICTS, User
from schemas import AnalyticsResponse, OverviewOut
from services import analytics as svc

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _filters(
    date_from: datetime | None,
    date_to: datetime | None,
    district: str | None,
    category: str | None,
    department: str | None,
) -> dict[str, Any]:
    return {
        "date_from": date_from,
        "date_to": date_to,
        "district": district,
        "category": category,
        "department": department,
    }


@router.get("/overview", response_model=OverviewOut)
def overview(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    district: str | None = Query(None),
    category: str | None = Query(None),
    department: str | None = Query(None),
):
    df = svc.frame(db, **_filters(date_from, date_to, district, category, department))
    return OverviewOut(**svc.overview(df))


@router.get("/districts", response_model=AnalyticsResponse)
def districts(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    df = svc.frame(db)
    payload = svc.by_district(df)
    return AnalyticsResponse(**payload)


@router.get("/departments", response_model=AnalyticsResponse)
def departments(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    df = svc.frame(db)
    return AnalyticsResponse(**svc.by_department(df))


@router.get("/categories", response_model=AnalyticsResponse)
def categories(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return AnalyticsResponse(**svc.category_distribution(svc.frame(db)))


@router.get("/status", response_model=AnalyticsResponse)
def status_breakdown(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return AnalyticsResponse(**svc.status_distribution(svc.frame(db)))


@router.get("/trends", response_model=AnalyticsResponse)
def trends(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    district: str | None = None,
    category: str | None = None,
):
    return AnalyticsResponse(**svc.monthly_trends(svc.frame(db, district=district, category=category)))


@router.get("/reopened", response_model=AnalyticsResponse)
def reopened(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return AnalyticsResponse(**svc.reopened_trend(svc.frame(db)))


@router.get("/priority", response_model=AnalyticsResponse)
def priority(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return AnalyticsResponse(**svc.priority_distribution(svc.frame(db)))


@router.get("/recurring-locations", response_model=AnalyticsResponse)
def recurring_locations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return AnalyticsResponse(**svc.recurring_locations(svc.frame(db)))


@router.get("/heatmap")
def heatmap(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return svc.heatmap(svc.frame(db))


@router.get("/district/{district_name}")
def district_detail(district_name: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if district_name not in DISTRICTS:
        raise HTTPException(status_code=404, detail=f"Unknown district. Expected one of {DISTRICTS}")
    return svc.district_detail(svc.frame(db), district_name)


@router.get("/patterns")
def recurring_patterns(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    district: str | None = None,
    category: str | None = None,
    limit: int = Query(8, ge=1, le=25),
):
    """Live TF-IDF clustering used for the "recurring patterns" KPI drill-down."""
    query = db.query(Complaint)
    if district:
        query = query.filter(Complaint.district == district)
    if category:
        query = query.filter(Complaint.category == category)
    complaints = query.all()
    engine = build_engine(docs_from_complaints(complaints))
    clusters = engine.clusters(0.40)[:limit]
    issues = build_root_causes(complaints, clusters, min_support=2, district=district, category=category)
    return {
        "clusters": [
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
            for c in clusters
        ],
        "issues": issues[:limit],
        "engine": "tfidf-cosine-unionfind-v1",
        "analysed_complaints": len(complaints),
    }
