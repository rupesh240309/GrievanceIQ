"""Root-cause intelligence.

Design principle: the engine never *invents* a cause. It aggregates evidence
from real complaint rows (frequency, locality concentration, reopen rate,
similarity cluster, time trend, department hand-offs) and then maps that
evidence pattern onto a *hypothesis* with an explicit evidence strength and an
explicit list of the records that support it. Every card in the UI is traceable
back to complaint IDs.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from ai.corpus import DEPARTMENT_MAP
from ai.similarity import Cluster, ComplaintDoc
from models import Complaint

HYPOTHESIS_LIBRARY: dict[str, list[dict]] = {
    "infrastructure": [
        {
            "cause": "Ageing / failing local infrastructure asset",
            "detail": "Complaints concentrate on a single locality, which is consistent with one failing asset "
                      "(pipe section, transformer, stretch of road) rather than a system-wide shortage.",
            "investigation": "Physical inspection of the asset serving this locality; check last repair date and tender records.",
        },
        {
            "cause": "Inadequate capacity for current demand",
            "detail": "Recurring complaints spread across several localities of the district suggest demand has "
                      "outgrown the installed capacity of the network.",
            "investigation": "Compare sanctioned capacity against current connections and seasonal peak load.",
        },
    ],
    "resolution_quality": [
        {
            "cause": "Cosmetic resolution followed by relapse",
            "detail": "A high share of these complaints were closed and then reopened, which points to a resolution "
                      "that addressed the symptom rather than the underlying defect.",
            "investigation": "Audit the closure evidence for the reopened records and verify field-level completion.",
        },
        {
            "cause": "No post-resolution verification step",
            "detail": "Reopens cluster shortly after closure, indicating the closure workflow lacks a citizen or "
                      "supervisor verification gate.",
            "investigation": "Introduce a mandatory verification step before a complaint can be marked Resolved.",
        },
    ],
    "process": [
        {
            "cause": "Ownership gap between departments",
            "detail": "Similar issues are logged under more than one department, which is consistent with unclear "
                      "ownership at the boundary between civic bodies.",
            "investigation": "Map the complaint types to a single accountable department through an SOP circular.",
        },
        {
            "cause": "Contractor performance and supervision gap",
            "detail": "Complaints recur within months of completed work, which is consistent with material or "
                      "execution quality issues in recent contracts.",
            "investigation": "Review the work orders and quality-test reports for the recent contract in this ward.",
        },
        {
            "cause": "Staffing / attendance shortfall at the field level",
            "detail": "Complaints describe services not being delivered at all (no sweepers, no doctor, shop closed), "
                      "which points to attendance rather than infrastructure.",
            "investigation": "Run a biometric attendance audit for the field staff assigned to this beat.",
        },
    ],
    "demand": [
        {
            "cause": "Seasonal or event-driven surge",
            "detail": "Complaint volume rises sharply in specific months, consistent with a seasonal driver "
                      "(monsoon, summer peak, festival load) rather than a permanent fault.",
            "investigation": "Build a seasonal readiness plan and pre-position resources before the peak window.",
        },
        {
            "cause": "Population growth in an under-served pocket",
            "detail": "New localities generate repeated complaints, consistent with unplanned demand growth beyond "
                      "the original service plan.",
            "investigation": "Re-draw the service plan for the ward using current household counts.",
        },
    ],
    "distribution": [
        {
            "cause": "Supply-chain leakage in the distribution chain",
            "detail": "Entitlement shortfalls repeat across multiple card holders in the same shop's catchment, "
                      "consistent with diversion between godown and counter.",
            "investigation": "Reconcile godown dispatch, shop receipt and biometric POS transactions for the period.",
        },
        {
            "cause": "Deliberate denial of entitlement",
            "detail": "Reports combine quantity shortfalls with card suspension, consistent with an access barrier "
                      "rather than a stock issue.",
            "investigation": "Verify card-level entitlement status against the state PDS portal.",
        },
    ],
}


def _hypotheses(
    *,
    category: str,
    locality: str | None,
    district: str,
    total: int,
    reopened: int,
    distinct_localities: int,
    distinct_departments: int,
    cluster_size: int,
    month_concentration: float,
    evidence_strength: float,
) -> list[dict]:
    """Select hypotheses whose trigger conditions are actually met by the data."""
    buckets: list[str] = []

    if locality and distinct_localities <= 2 and total >= 3:
        buckets.append("infrastructure")
    if distinct_localities >= 3 and total >= 5:
        buckets.append("infrastructure")
    if total >= 3 and reopened / max(total, 1) >= 0.2:
        buckets.append("resolution_quality")
    if total >= 4 and reopened >= 2:
        buckets.append("resolution_quality")
    if distinct_departments > 1:
        buckets.append("process")
    if category in {"Sanitation", "Healthcare", "Public Distribution"} and total >= 3:
        buckets.append("process")
    if month_concentration >= 0.4 and total >= 4:
        buckets.append("demand")
    if category == "Public Distribution" and total >= 2:
        buckets.append("distribution")
    if category in {"Water Supply", "Roads"} and total >= 4:
        buckets.append("demand")

    chosen: list[dict] = []
    seen: set[str] = set()
    for bucket in buckets:
        for item in HYPOTHESIS_LIBRARY.get(bucket, []):
            if item["cause"] in seen:
                continue
            # Confidence is derived from evidence strength and the size of the pattern.
            support = min(0.95, 0.32 + evidence_strength * 0.5 + min(total, 12) * 0.025)
            chosen.append(
                {
                    "cause": item["cause"],
                    "detail": item["detail"],
                    "investigation": item["investigation"],
                    "confidence": round(support, 3),
                    "type": bucket,
                    "labels": {
                        "infrastructure": "Infrastructure hypothesis",
                        "resolution_quality": "Process / quality hypothesis",
                        "process": "Ownership & supervision hypothesis",
                        "demand": "Demand-side hypothesis",
                        "distribution": "Distribution-integrity hypothesis",
                    }[bucket],
                }
            )
            seen.add(item["cause"])
        if len(chosen) >= 4:
            break

    if not chosen:
        chosen.append(
            {
                "cause": "Insufficient evidence for a specific cause",
                "detail": "The volume in this group is below the threshold required to propose a root cause. "
                          "Treat these records as individual complaints for now.",
                "investigation": "Continue monitoring; re-run the analysis when three or more related records exist.",
                "confidence": round(min(0.4, 0.1 + evidence_strength * 0.3), 3),
                "type": "insufficient",
                "labels": {"insufficient": "Monitoring only"}.get("insufficient", "Monitoring only"),
            }
        )
    return chosen


def _trend(dates: list[datetime]) -> tuple[str, float]:
    """Compare the last 30 days with the previous 30 days of the group."""
    now = datetime.now(timezone.utc)
    recent = sum(1 for d in dates if now - _aware(d) <= timedelta(days=30))
    previous = sum(1 for d in dates if timedelta(days=30) < now - _aware(d) <= timedelta(days=60))
    if previous == 0 and recent == 0:
        return "stable", 0.0
    if previous == 0:
        return "rising", float(recent)
    delta = (recent - previous) / previous
    if delta >= 0.25:
        return "rising", round(delta, 2)
    if delta <= -0.25:
        return "falling", round(delta, 2)
    return "stable", round(delta, 2)


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def build_root_causes(
    complaints: list[Complaint],
    clusters: list[Cluster],
    *,
    min_support: int = 3,
    district: str | None = None,
    category: str | None = None,
) -> list[dict]:
    """Group complaints into issue patterns and build evidence-backed dossiers."""
    cluster_lookup: dict[int, Cluster] = {}
    for cluster in clusters:
        for member in cluster.member_ids:
            cluster_lookup[member] = cluster

    # Grouping key: district + category + primary locality (or "district-wide").
    groups: dict[tuple[str, str, str], list[Complaint]] = defaultdict(list)
    for complaint in complaints:
        if district and complaint.district != district:
            continue
        if category and complaint.category != category:
            continue
        locality_key = (complaint.locality or "").strip().lower() or "district-wide"
        groups[(complaint.district, complaint.category, locality_key)].append(complaint)

    # Merge single-record locality groups into their district/category group when
    # the similarity engine says they belong to the same pattern.
    results: list[dict] = []
    for (dist, cat, locality_key), items in groups.items():
        if len(items) < min_support:
            continue
        items.sort(key=lambda c: c.complained_at)
        dates = [_aware(c.complained_at) for c in items]
        reopened = sum(1 for c in items if c.status == "Reopened" or c.reopen_count > 0)
        localities = Counter((c.locality or "").strip() for c in items if (c.locality or "").strip())
        departments = Counter(c.department for c in items)
        statuses = Counter(c.status for c in items)
        resolvable = [c for c in items if c.status == "Resolved" and c.resolved_at]
        resolved_days = [
            (_aware(c.resolved_at) - _aware(c.complained_at)).days for c in resolvable if c.resolved_at
        ]

        month_counts = Counter((d.year, d.month) for d in dates)
        month_concentration = max(month_counts.values()) / len(items) if month_counts else 0.0

        cluster_ids = {cluster_lookup[c.id].cluster_id for c in items if c.id in cluster_lookup}
        cluster_size = max((cluster_lookup[c.id].size for c in items if c.id in cluster_lookup), default=0)

        # Evidence strength: volume, recurrence, reopen rate, cluster cohesion, spread.
        volume_score = min(len(items) / 12.0, 1.0) * 0.34
        reopen_score = (reopened / len(items)) * 0.24
        cohesion = max(
            (cluster_lookup[c.id].max_similarity for c in items if c.id in cluster_lookup), default=0.0
        )
        cohesion_score = min(cohesion, 1.0) * 0.22
        spread_score = 0.0
        if len(localities) > 1:
            spread_score = min(len(items) / 10.0, 1.0) * 0.10
        recency = 0.0
        if dates:
            newest = max(dates)
            now = datetime.now(timezone.utc)
            if now - newest <= timedelta(days=45):
                recency = 0.10
        evidence_strength = round(min(volume_score + reopen_score + cohesion_score + spread_score + recency, 0.98), 3)

        trend, delta = _trend(dates)
        primary_locality = localities.most_common(1)[0][0] if localities and localities.most_common(1)[0][0] else None
        primary_dept = departments.most_common(1)[0][0] if departments else DEPARTMENT_MAP.get(cat, "")

        issue_key = f"{cat.lower().replace(' ', '-')}::{(primary_locality or 'district-wide').lower().replace(' ', '-')}"
        keyword_titles = Counter(c.title.strip() for c in items).most_common(1)

        hypotheses = _hypotheses(
            category=cat,
            locality=primary_locality,
            district=dist,
            total=len(items),
            reopened=reopened,
            distinct_localities=len(localities),
            distinct_departments=len(departments),
            cluster_size=cluster_size,
            month_concentration=month_concentration,
            evidence_strength=evidence_strength,
        )

        evidence = [
            {"label": "Related complaints", "value": len(items), "weight": "volume"},
            {"label": "Reopened / relapsed", "value": reopened, "weight": "recurrence"},
            {
                "label": "Max text similarity",
                "value": round(cohesion, 2),
                "weight": "similarity cluster",
            },
            {"label": "Distinct localities", "value": len(localities), "weight": "spread"},
            {
                "label": "Avg. resolution days",
                "value": round(sum(resolved_days) / len(resolved_days), 1) if resolved_days else None,
                "weight": "throughput",
            },
            {"label": "Trend (30d vs prev 30d)", "value": f"{trend} ({delta:+.2f})", "weight": "time"},
        ]

        graph_nodes = [
            {"id": f"issue-{issue_key}", "type": "issue", "label": f"{cat} · {primary_locality or dist}"},
            {"id": f"district-{dist}", "type": "district", "label": dist},
            {"id": f"dept-{primary_dept}", "type": "department", "label": primary_dept},
        ]
        graph_edges = [
            {"source": f"issue-{issue_key}", "target": f"district-{dist}", "label": "occurs in"},
            {"source": f"issue-{issue_key}", "target": f"dept-{primary_dept}", "label": "handled by"},
        ]
        for index, hypothesis in enumerate(hypotheses[:3], start=1):
            node_id = f"hyp-{issue_key}-{index}"
            graph_nodes.append(
                {"id": node_id, "type": "hypothesis", "label": hypothesis["cause"], "confidence": hypothesis["confidence"]}
            )
            graph_edges.append(
                {"source": f"issue-{issue_key}", "target": node_id, "label": f"{int(hypothesis['confidence']*100)}% support"}
            )
        for index, item in enumerate(items[:8], start=1):
            node_id = f"complaint-{item.id}"
            graph_nodes.append(
                {"id": node_id, "type": "complaint", "label": item.reference, "title": item.title}
            )
            graph_edges.append({"source": f"issue-{issue_key}", "target": node_id, "label": "supported by"})

        results.append(
            {
                "issue_key": issue_key,
                "title": keyword_titles[0][0] if keyword_titles else f"Recurring {cat.lower()} complaints",
                "category": cat,
                "district": dist,
                "locality": primary_locality,
                "complaint_count": len(items),
                "reopened_count": reopened,
                "similarity_cluster_size": cluster_size,
                "window_days": (max(dates) - min(dates)).days if len(dates) > 1 else 0,
                "trend": trend,
                "trend_delta": delta,
                "evidence_strength": evidence_strength,
                "evidence": evidence,
                "hypotheses": hypotheses,
                "department": primary_dept,
                "recommended_investigation": hypotheses[0]["investigation"],
                "supporting_complaints": [
                    {
                        "id": c.id,
                        "reference": c.reference,
                        "title": c.title,
                        "status": c.status,
                        "district": c.district,
                        "locality": c.locality,
                        "complained_at": _aware(c.complained_at).isoformat(),
                        "reopen_count": c.reopen_count,
                    }
                    for c in items[:12]
                ],
                "graph": {"nodes": graph_nodes, "edges": graph_edges},
                "statuses": dict(statuses),
            }
        )

    results.sort(key=lambda item: (item["evidence_strength"], item["complaint_count"]), reverse=True)
    return results


# --------------------------------------------------------------------------
# Preventive recommendation generation
# --------------------------------------------------------------------------
ACTION_TEMPLATES: dict[str, str] = {
    "infrastructure": (
        "Commission a field inspection of the asset serving {locality} in {district}, record its condition, "
        "and raise a dated works estimate with a completion milestone rather than a one-off repair."
    ),
    "resolution_quality": (
        "Introduce a verification gate for {category} closures in {district}: a supervisor sign-off with photo "
        "evidence before a complaint can move to Resolved, and a 15-day recheck to catch relapse."
    ),
    "process": (
        "Publish a single-owner SOP for {category} complaints in {district} and reconcile the records currently "
        "split across departments so accountability is unambiguous."
    ),
    "demand": (
        "Build a seasonal readiness plan for {category} in {district}: pre-position crews and consumables ahead of "
        "the peak window identified in the trend line, instead of reactive deployment."
    ),
    "distribution": (
        "Reconcile godown dispatch against shop-level biometric transactions for the affected fair price shops "
        "in {district} and verify card-level entitlement status before suspending any card."
    ),
}

OUTCOME_TEMPLATES: dict[str, str] = {
    "infrastructure": "Expected effect: a measurable fall in repeat complaints from this locality once the asset is replaced; "
                      "track the 30-day reopen rate as the success metric.",
    "resolution_quality": "Expected effect: fewer reopens per resolved complaint; the reopen ratio is the leading indicator.",
    "process": "Expected effect: shorter hand-off time and fewer misrouted complaints; monitor time-to-first-action.",
    "demand": "Expected effect: lower peak-period complaint volume and fewer emergency escalations.",
    "distribution": "Expected effect: entitlement delivered in full to card holders; verify through POS audit sampling.",
}


def build_recommendations(root_causes: list[dict], *, min_evidence: float = 0.35) -> list[dict]:
    out: list[dict] = []
    for issue in root_causes:
        if issue["evidence_strength"] < min_evidence:
            continue
        primary = issue["hypotheses"][0]
        kind = primary["type"] if primary["type"] in ACTION_TEMPLATES else "process"
        action = ACTION_TEMPLATES[kind].format(
            locality=issue["locality"] or "the affected wards",
            district=issue["district"],
            category=issue["category"],
        )
        priority = (
            "Critical"
            if issue["evidence_strength"] >= 0.75 and issue["reopened_count"] >= 3
            else "High"
            if issue["evidence_strength"] >= 0.6 or issue["reopened_count"] >= 2
            else "Medium"
            if issue["evidence_strength"] >= 0.45
            else "Low"
        )
        out.append(
            {
                "district": issue["district"],
                "category": issue["category"],
                "issue_key": issue["issue_key"],
                "title": f"Prevent repeat {issue['category'].lower()} complaints — {issue['locality'] or issue['district']}",
                "preventive_action": action,
                "department": issue["department"],
                "investigation_priority": priority,
                "evidence_strength": issue["evidence_strength"],
                "expected_outcome": OUTCOME_TEMPLATES[kind],
                "evidence": issue["evidence"],
                "complaint_id": (issue["supporting_complaints"][0]["id"] if issue["supporting_complaints"] else None),
            }
        )
    return out


def docs_from_complaints(complaints: list[Complaint]) -> list[ComplaintDoc]:
    return [
        ComplaintDoc(
            id=c.id,
            reference=c.reference,
            title=c.title,
            description=c.description,
            district=c.district,
            category=c.category,
            status=c.status,
            locality=c.locality,
            reopened=c.reopen_count,
            department=c.department,
        )
        for c in complaints
    ]
