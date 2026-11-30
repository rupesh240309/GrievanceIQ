"""Analytics computations.

All figures are derived from the complaints table with Pandas / SQL aggregation.
Nothing is mocked: if the table is empty, the API returns zeros.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import pandas as pd
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Query, Session

from models import Complaint, DISTRICTS, COMPLAINT_CATEGORIES

STATUS_ORDER = ["Open", "Under Review", "In Progress", "Resolved", "Reopened"]


def apply_filters(
    query: Query,
    *,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    district: str | None = None,
    category: str | None = None,
    status: str | None = None,
    department: str | None = None,
    priority: str | None = None,
    search: str | None = None,
) -> Query:
    conditions = []
    if date_from:
        conditions.append(Complaint.complained_at >= date_from)
    if date_to:
        conditions.append(Complaint.complained_at <= date_to)
    if district:
        conditions.append(Complaint.district == district)
    if category:
        conditions.append(Complaint.category == category)
    if status:
        conditions.append(Complaint.status == status)
    if department:
        conditions.append(Complaint.department == department)
    if priority:
        conditions.append(Complaint.priority == priority)
    if search:
        needle = f"%{search.strip()}%"
        conditions.append(
            or_(
                Complaint.title.ilike(needle),
                Complaint.description.ilike(needle),
                Complaint.reference.ilike(needle),
                Complaint.locality.ilike(needle),
            )
        )
    if conditions:
        query = query.filter(and_(*conditions))
    return query


def frame(db: Session, **filters) -> pd.DataFrame:
    query = apply_filters(db.query(Complaint), **filters)
    rows = query.all()
    records = [
        {
            "id": c.id,
            "reference": c.reference,
            "title": c.title,
            "category": c.category,
            "department": c.department,
            "district": c.district,
            "locality": (c.locality or "Unspecified"),
            "status": c.status,
            "priority": c.priority,
            "reopen_count": c.reopen_count,
            "complained_at": c.complained_at,
            "resolved_at": c.resolved_at,
            "is_synthetic": c.is_synthetic,
        }
        for c in rows
    ]
    df = pd.DataFrame(records)
    if df.empty:
        return df
    df["complained_at"] = pd.to_datetime(df["complained_at"], utc=True, errors="coerce")
    df["resolved_at"] = pd.to_datetime(df["resolved_at"], utc=True, errors="coerce")
    df["month"] = df["complained_at"].dt.strftime("%Y-%m")
    df["resolution_days"] = (df["resolved_at"] - df["complained_at"]).dt.total_seconds() / 86400
    df["is_reopened"] = (df["status"] == "Reopened") | (df["reopen_count"] > 0)
    return df


def _safe_rate(numerator: float, denominator: float) -> float:
    if not denominator:
        return 0.0
    return round(float(numerator) / float(denominator) * 100, 2)


def overview(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {
            "total_complaints": 0,
            "open_complaints": 0,
            "resolved_complaints": 0,
            "reopened_complaints": 0,
            "in_progress_complaints": 0,
            "under_review_complaints": 0,
            "repeat_rate": 0.0,
            "recurring_patterns": 0,
            "avg_resolution_days": None,
            "high_priority_open": 0,
            "synthetic_share": 0.0,
        }
    total = int(len(df))
    resolved = int((df["status"] == "Resolved").sum())
    reopened = int(df["is_reopened"].sum())
    resolved_days = df.loc[df["status"] == "Resolved", "resolution_days"].dropna()
    resolved_days = resolved_days[resolved_days >= 0]
    return {
        "total_complaints": total,
        "open_complaints": int((df["status"] == "Open").sum()),
        "resolved_complaints": resolved,
        "reopened_complaints": reopened,
        "in_progress_complaints": int(df["status"].isin(["In Progress"]).sum()),
        "under_review_complaints": int((df["status"] == "Under Review").sum()),
        "repeat_rate": _safe_rate(reopened, total),
        "recurring_patterns": int((df.groupby(["district", "category", "locality"]).size() >= 3).sum()),
        "avg_resolution_days": round(float(resolved_days.mean()), 1) if not resolved_days.empty else None,
        "high_priority_open": int(
            (df["status"].isin(["Open", "Under Review", "In Progress", "Reopened"]) & df["priority"].isin(["High", "Critical"])).sum()
        ),
        "synthetic_share": _safe_rate(int(df["is_synthetic"].sum()), total),
    }


def by_district(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {"source": "complaints"}}
    grouped = df.groupby("district").agg(
        total=("id", "count"),
        resolved=("status", lambda s: (s == "Resolved").sum()),
        reopened=("is_reopened", "sum"),
        critical=("priority", lambda s: s.isin(["High", "Critical"]).sum()),
    )
    grouped["open"] = df[df["status"].isin(["Open", "Under Review", "In Progress"])].groupby("district").size().reindex(grouped.index, fill_value=0)
    grouped["reopen_rate"] = (grouped["reopened"] / grouped["total"] * 100).round(2)
    grouped = grouped.sort_values("total", ascending=False)
    buckets = [
        {
            "label": district,
            "value": int(row["total"]),
            "extra": {
                "open": int(row["open"]),
                "resolved": int(row["resolved"]),
                "reopened": int(row["reopened"]),
                "high_priority": int(row["critical"]),
                "reopen_rate": float(row["reopen_rate"]),
            },
        }
        for district, row in grouped.iterrows()
    ]
    series = _status_series(df, "district")
    return {"buckets": buckets, "series": series, "meta": {"districts": DISTRICTS}}


def by_department(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {"source": "complaints"}}
    grouped = df.groupby("department").agg(
        total=("id", "count"),
        resolved=("status", lambda s: (s == "Resolved").sum()),
        reopened=("is_reopened", "sum"),
        avg_priority=("priority", lambda s: round(float(s.map({"Low": 1, "Medium": 2, "High": 3, "Critical": 4}).mean()), 2)),
    )
    grouped["reopen_rate"] = (grouped["reopened"] / grouped["total"] * 100).round(2)
    grouped = grouped.sort_values("total", ascending=False)
    buckets = [
        {
            "label": dept,
            "value": int(row["total"]),
            "extra": {
                "resolved": int(row["resolved"]),
                "reopened": int(row["reopened"]),
                "reopen_rate": float(row["reopen_rate"]),
                "avg_priority": float(row["avg_priority"]),
            },
        }
        for dept, row in grouped.iterrows()
    ]
    return {"buckets": buckets, "series": _status_series(df, "department"), "meta": {}}


def _status_series(df: pd.DataFrame, index_field: str) -> list[dict]:
    pivot = df.pivot_table(index=index_field, columns="status", values="id", aggfunc="count", fill_value=0)
    out = []
    for label, row in pivot.iterrows():
        out.append(
            {
                "label": label,
                "values": {status: float(row.get(status, 0)) for status in STATUS_ORDER if status in pivot.columns},
            }
        )
    return out


def category_distribution(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    counts = df.groupby("category").size().sort_values(ascending=False)
    total = counts.sum()
    return {
        "buckets": [
            {"label": cat, "value": int(value), "extra": {"share": _safe_rate(value, total)}} for cat, value in counts.items()
        ],
        "series": [],
        "meta": {"total": int(total)},
    }


def status_distribution(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    counts = df.groupby("status").size()
    total = counts.sum()
    ordered = [s for s in STATUS_ORDER if s in counts.index] + [s for s in counts.index if s not in STATUS_ORDER]
    return {
        "buckets": [
            {"label": status, "value": int(counts[status]), "extra": {"share": _safe_rate(counts[status], total)}}
            for status in ordered
        ],
        "series": [],
        "meta": {"total": int(total)},
    }


def monthly_trends(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    months = sorted(df["month"].dropna().unique())
    series = []
    for month in months:
        slice_df = df[df["month"] == month]
        series.append(
            {
                "label": month,
                "values": {
                    "total": float(len(slice_df)),
                    "resolved": float((slice_df["status"] == "Resolved").sum()),
                    "reopened": float(slice_df["is_reopened"].sum()),
                    "open": float(slice_df["status"].isin(["Open", "Under Review", "In Progress"]).sum()),
                },
            }
        )
    return {
        "buckets": [{"label": s["label"], "value": s["values"]["total"]} for s in series],
        "series": series,
        "meta": {"months": len(months)},
    }


def priority_distribution(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    counts = df.groupby("priority").size()
    order = ["Critical", "High", "Medium", "Low"]
    return {
        "buckets": [
            {"label": p, "value": int(counts.get(p, 0))} for p in order if counts.get(p, 0)
        ],
        "series": [],
        "meta": {},
    }


def reopened_trend(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    reopened = df[df["is_reopened"]]
    by_month = reopened.groupby("month").size()
    totals = df.groupby("month").size()
    series = [
        {
            "label": month,
            "values": {
                "reopened": float(by_month.get(month, 0)),
                "total": float(totals.get(month, 0)),
                "rate": _safe_rate(by_month.get(month, 0), totals.get(month, 0)),
            },
        }
        for month in sorted(totals.index)
    ]
    by_category = reopened.groupby("category").size().sort_values(ascending=False)
    return {
        "buckets": [{"label": c, "value": int(v)} for c, v in by_category.items()],
        "series": series,
        "meta": {
            "total_reopened": int(len(reopened)),
            "reopen_rate": _safe_rate(len(reopened), len(df)),
            "reopened_by_district": [
                {"label": d, "value": int(v)} for d, v in reopened.groupby("district").size().sort_values(ascending=False).items()
            ],
        },
    }


def recurring_locations(df: pd.DataFrame) -> dict[str, Any]:
    if df.empty:
        return {"buckets": [], "series": [], "meta": {}}
    grouped = df.groupby(["district", "locality", "category"]).agg(total=("id", "count"), reopened=("is_reopened", "sum"))
    grouped = grouped[grouped["total"] >= 2].sort_values("total", ascending=False).head(15)
    return {
        "buckets": [
            {
                "label": f"{locality} · {category}",
                "value": int(row["total"]),
                "extra": {"district": district, "reopened": int(row["reopened"])},
            }
            for (district, locality, category), row in grouped.iterrows()
        ],
        "series": [],
        "meta": {"min_support": 2},
    }


def heatmap(df: pd.DataFrame) -> dict[str, Any]:
    """District × category intensity, used by the district intelligence heat grid."""
    matrix = []
    if df.empty:
        return {"meta": {"matrix": [], "districts": DISTRICTS, "categories": COMPLAINT_CATEGORIES}}
    pivot = df.pivot_table(index="district", columns="category", values="id", aggfunc="count", fill_value=0)
    rate = df.pivot_table(index="district", columns="category", values="is_reopened", aggfunc="mean", fill_value=0)
    for district in DISTRICTS:
        row = []
        for category in COMPLAINT_CATEGORIES:
            count = int(pivot.at[district, category]) if district in pivot.index and category in pivot.columns else 0
            reopen_share = float(rate.at[district, category]) if district in rate.index and category in rate.columns else 0.0
            row.append({"count": count, "reopen_share": round(reopen_share * 100, 1)})
        matrix.append({"district": district, "cells": row})
    peak = int(pivot.to_numpy().max()) if not pivot.empty else 0
    return {
        "meta": {
            "matrix": matrix,
            "categories": COMPLAINT_CATEGORIES,
            "districts": DISTRICTS,
            "peak": peak,
            "note": "Intensity is complaint volume per district-category pair from the live database.",
        }
    }


def district_detail(df: pd.DataFrame, district: str) -> dict[str, Any]:
    subset = df[df["district"] == district]
    if subset.empty:
        return {"district": district, "overview": overview(subset), "buckets": {}, "series": {}, "meta": {"empty": True}}
    localities = subset.groupby("locality").agg(total=("id", "count"), reopened=("is_reopened", "sum")).sort_values("total", ascending=False).head(10)
    departments = subset.groupby("department").size().sort_values(ascending=False)
    categories = subset.groupby("category").size().sort_values(ascending=False)
    months = sorted(subset["month"].dropna().unique())
    return {
        "district": district,
        "overview": overview(subset),
        "buckets": {
            "localities": [
                {"label": loc, "value": int(row["total"]), "extra": {"reopened": int(row["reopened"])}}
                for loc, row in localities.iterrows()
            ],
            "departments": [{"label": d, "value": int(v)} for d, v in departments.items()],
            "categories": [{"label": c, "value": int(v)} for c, v in categories.items()],
            "status": status_distribution(subset)["buckets"],
        },
        "series": {
            "monthly": [
                {
                    "label": month,
                    "values": {
                        "total": float((subset["month"] == month).sum()),
                        "reopened": float(((subset["month"] == month) & subset["is_reopened"]).sum()),
                    },
                }
                for month in months
            ]
        },
        "meta": {
            "reopen_rate": _safe_rate(int(subset["is_reopened"].sum()), len(subset)),
            "top_locality": localities.index[0] if len(localities) else None,
        },
    }


def summary_for_ai(df: pd.DataFrame) -> dict[str, Any]:
    """Compact aggregate dict handed to the report exporter."""
    return {
        "overview": overview(df),
        "districts": by_district(df)["buckets"],
        "departments": by_department(df)["buckets"],
        "categories": category_distribution(df)["buckets"],
        "status": status_distribution(df)["buckets"],
        "trends": monthly_trends(df)["series"],
    }
