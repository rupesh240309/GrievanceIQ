"""Pydantic (v2) request/response schemas with validation."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from models import COMPLAINT_CATEGORIES, DISTRICTS, ComplaintStatus, Priority

StatusLiteral = Literal["Open", "Under Review", "In Progress", "Resolved", "Reopened"]
PriorityLiteral = Literal["Low", "Medium", "High", "Critical"]


# --------------------------------------------------------------------------
# Auth
# --------------------------------------------------------------------------
class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["administrator", "officer"] = "officer"
    department: str | None = Field(default=None, max_length=120)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("Password must contain at least one letter and one digit")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str
    department: str | None = None
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


# --------------------------------------------------------------------------
# Complaints
# --------------------------------------------------------------------------
class ComplaintBase(BaseModel):
    title: str = Field(min_length=5, max_length=240)
    description: str = Field(min_length=15, max_length=6000)
    language: Literal["en", "hi"] = "en"
    category: str
    district: str
    locality: str | None = Field(default=None, max_length=160)
    department: str | None = Field(default=None, max_length=120)
    priority: PriorityLiteral = "Medium"
    status: StatusLiteral = "Open"
    complained_at: datetime | None = None

    @field_validator("category")
    @classmethod
    def valid_category(cls, value: str) -> str:
        if value not in COMPLAINT_CATEGORIES:
            raise ValueError(f"category must be one of {COMPLAINT_CATEGORIES}")
        return value

    @field_validator("district")
    @classmethod
    def valid_district(cls, value: str) -> str:
        if value not in DISTRICTS:
            raise ValueError(f"district must be one of {DISTRICTS}")
        return value


class ComplaintCreate(ComplaintBase):
    pass


class ComplaintUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=240)
    description: str | None = Field(default=None, min_length=15, max_length=6000)
    category: str | None = None
    district: str | None = None
    locality: str | None = Field(default=None, max_length=160)
    department: str | None = Field(default=None, max_length=120)
    priority: PriorityLiteral | None = None
    status: StatusLiteral | None = None
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("category")
    @classmethod
    def valid_category(cls, value: str | None) -> str | None:
        if value is not None and value not in COMPLAINT_CATEGORIES:
            raise ValueError(f"category must be one of {COMPLAINT_CATEGORIES}")
        return value

    @field_validator("district")
    @classmethod
    def valid_district(cls, value: str | None) -> str | None:
        if value is not None and value not in DISTRICTS:
            raise ValueError(f"district must be one of {DISTRICTS}")
        return value


class HistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    from_status: str | None = None
    to_status: str | None = None
    note: str | None = None
    actor_name: str | None = None
    created_at: datetime


class ComplaintOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference: str
    title: str
    description: str
    language: str
    category: str
    department: str
    district: str
    locality: str | None
    status: str
    priority: str
    is_synthetic: bool
    reopen_count: int
    complained_at: datetime
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ComplaintDetail(ComplaintOut):
    history: list[HistoryOut] = []
    latest_analysis: dict[str, Any] | None = None


class ComplaintPage(BaseModel):
    items: list[ComplaintOut]
    total: int
    page: int
    page_size: int
    pages: int


# --------------------------------------------------------------------------
# AI
# --------------------------------------------------------------------------
class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=10, max_length=6000)
    title: str | None = Field(default=None, max_length=240)
    district: str | None = None
    complaint_id: int | None = None

    @field_validator("district")
    @classmethod
    def valid_district(cls, value: str | None) -> str | None:
        if value is not None and value not in DISTRICTS:
            raise ValueError(f"district must be one of {DISTRICTS}")
        return value


class SimilarComplaint(BaseModel):
    id: int
    reference: str
    title: str
    district: str
    category: str
    status: str
    similarity: float


class AnalysisOut(BaseModel):
    predicted_category: str
    category_confidence: float
    category_scores: dict[str, float]
    suggested_department: str
    suggested_priority: str
    priority_score: float
    priority_reasons: list[str]
    summary: str
    keywords: list[str]
    language_detected: str
    similar_complaints: list[SimilarComplaint]
    engine: str


class SimilarityRequest(BaseModel):
    text_a: str | None = Field(default=None, max_length=6000)
    text_b: str | None = Field(default=None, max_length=6000)
    complaint_id: int | None = None
    district: str | None = None
    limit: int = Field(default=8, ge=1, le=50)


class SimilarityPair(BaseModel):
    complaint_a_id: int
    complaint_a_reference: str
    complaint_a_title: str
    complaint_b_id: int
    complaint_b_reference: str
    complaint_b_title: str
    similarity: float
    district: str
    category: str
    status_a: str
    status_b: str
    review_decision: str | None = None


class SimilarityResponse(BaseModel):
    pairs: list[SimilarityPair]
    threshold: float
    duplicate_threshold: float
    clusters: list[dict[str, Any]]
    engine: str


class ReviewRequest(BaseModel):
    complaint_a_id: int
    complaint_b_id: int
    similarity: float
    decision: Literal["duplicate", "distinct"]
    note: str | None = Field(default=None, max_length=1000)


# --------------------------------------------------------------------------
# Analytics
# --------------------------------------------------------------------------
class OverviewOut(BaseModel):
    total_complaints: int
    open_complaints: int
    resolved_complaints: int
    reopened_complaints: int
    in_progress_complaints: int
    under_review_complaints: int
    repeat_rate: float
    recurring_patterns: int
    avg_resolution_days: float | None
    high_priority_open: int
    synthetic_share: float


class Bucket(BaseModel):
    label: str
    value: float
    extra: dict[str, Any] | None = None


class SeriesPoint(BaseModel):
    label: str
    values: dict[str, float]


class AnalyticsResponse(BaseModel):
    buckets: list[Bucket]
    series: list[SeriesPoint] = []
    meta: dict[str, Any] = {}


# --------------------------------------------------------------------------
# Recommendations
# --------------------------------------------------------------------------
class RecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    complaint_id: int | None
    district: str
    category: str
    issue_key: str
    title: str
    preventive_action: str
    department: str
    investigation_priority: str
    evidence_strength: float
    expected_outcome: str
    status: str
    review_note: str | None
    created_at: datetime
    updated_at: datetime
    evidence: list[dict[str, Any]] = []


class RecommendationCreate(BaseModel):
    complaint_id: int
    preventive_action: str | None = Field(default=None, max_length=2000)
    investigation_priority: PriorityLiteral | None = None
    expected_outcome: str | None = Field(default=None, max_length=2000)


class RecommendationUpdate(BaseModel):
    status: Literal["Proposed", "Accepted", "Rejected", "In Progress", "Completed"]
    review_note: str | None = Field(default=None, max_length=1000)


class RootCauseOut(BaseModel):
    issue_key: str
    title: str
    category: str
    district: str
    locality: str | None
    complaint_count: int
    reopened_count: int
    similarity_cluster_size: int
    window_days: int
    trend: str
    trend_delta: float
    evidence_strength: float
    evidence: list[dict[str, Any]]
    hypotheses: list[dict[str, Any]]
    department: str
    recommended_investigation: str
    supporting_complaints: list[dict[str, Any]]
    graph: dict[str, list[dict[str, Any]]]


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_email: str | None
    action: str
    entity: str
    entity_id: str | None
    detail: str | None
    created_at: datetime


class MessageOut(BaseModel):
    message: str
