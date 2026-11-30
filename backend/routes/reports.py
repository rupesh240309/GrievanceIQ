"""Report export (CSV + JSON) and audit trail endpoints."""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user, require_admin
from models import AuditLog, Complaint, Recommendation, User
from schemas import AuditOut
from services import analytics as svc

router = APIRouter(tags=["reports"])

CSV_COLUMNS = [
    ("reference", "Reference"),
    ("title", "Title"),
    ("category", "Category"),
    ("department", "Department"),
    ("district", "District"),
    ("locality", "Locality"),
    ("status", "Status"),
    ("priority", "Priority"),
    ("reopen_count", "Reopen Count"),
    ("complained_at", "Complained At"),
    ("resolved_at", "Resolved At"),
    ("is_synthetic", "Synthetic Data"),
]


@router.get("/reports/export")
def export_report(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    fmt: str = Query("csv", pattern="^(csv|json)$"),
    district: str | None = None,
    category: str | None = None,
    status: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
):
    df = svc.frame(db, district=district, category=category, status=status, date_from=date_from, date_to=date_to)
    complaints = (
        svc.apply_filters(db.query(Complaint), district=district, category=category, status=status,
                          date_from=date_from, date_to=date_to)
        .order_by(Complaint.complained_at.desc())
        .all()
    )

    if fmt == "csv":
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow([label for _, label in CSV_COLUMNS])
        for complaint in complaints:
            writer.writerow(
                [
                    complaint.reference,
                    complaint.title,
                    complaint.category,
                    complaint.department,
                    complaint.district,
                    complaint.locality or "",
                    complaint.status,
                    complaint.priority,
                    complaint.reopen_count,
                    complaint.complained_at.strftime("%Y-%m-%d %H:%M"),
                    complaint.resolved_at.strftime("%Y-%m-%d %H:%M") if complaint.resolved_at else "",
                    "yes" if complaint.is_synthetic else "no",
                ]
            )
        buffer.seek(0)
        stamp = datetime.utcnow().strftime("%Y%m%d-%H%M")
        return StreamingResponse(
            iter([buffer.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="grievanceiq-report-{stamp}.csv"'},
        )

    payload = {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "generated_by": user.email,
        "filters": {
            "district": district,
            "category": category,
            "status": status,
            "date_from": date_from.isoformat() if date_from else None,
            "date_to": date_to.isoformat() if date_to else None,
        },
        "summary": svc.summary_for_ai(df),
        "recommendations": [
            {
                "id": r.id,
                "district": r.district,
                "category": r.category,
                "title": r.title,
                "status": r.status,
                "investigation_priority": r.investigation_priority,
                "evidence_strength": r.evidence_strength,
            }
            for r in db.query(Recommendation).all()
        ],
        "data_note": "Synthetic demonstration data." if (not df.empty and bool(df["is_synthetic"].all())) else "Mixed dataset.",
    }
    return JSONResponse(payload)


from fastapi.responses import JSONResponse  # noqa: E402  (kept at bottom to avoid circular import noise)


@router.get("/audit", response_model=list[AuditOut])
def audit_log(
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
    limit: int = Query(80, ge=1, le=500),
    action: str | None = None,
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    return [AuditOut.model_validate(row) for row in query.order_by(AuditLog.created_at.desc()).limit(limit).all()]


@router.get("/users", response_model=list[dict])
def list_users(db: Session = Depends(get_db), user: User = Depends(require_admin)):
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "department": u.department,
            "is_active": u.is_active,
            "last_login_at": u.last_login_at,
        }
        for u in db.query(User).order_by(User.id).all()
    ]
