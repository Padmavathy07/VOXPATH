from collections import Counter, defaultdict
from sqlalchemy.orm import Session

from app.models.report import AccessibilityReport


def build_report_clusters(
    db: Session,
    precision: int = 2,
    include_sample: bool = True,
    status_filter: str | None = None,
) -> list[dict]:
    query = db.query(AccessibilityReport)
    if not include_sample:
        query = query.filter(AccessibilityReport.is_sample.is_(False))
    if status_filter:
        query = query.filter(AccessibilityReport.status == status_filter)

    reports = query.all()
    buckets: dict[tuple[float, float], list[AccessibilityReport]] = defaultdict(list)
    for rep in reports:
        key = (round(rep.latitude, precision), round(rep.longitude, precision))
        buckets[key].append(rep)

    clusters = []
    for idx, ((lat_cell, lng_cell), items) in enumerate(buckets.items()):
        avg_lat = sum(r.latitude for r in items) / len(items)
        avg_lng = sum(r.longitude for r in items) / len(items)
        cat_counts = dict(Counter(r.category for r in items))
        status_counts = dict(Counter(r.status for r in items))
        clusters.append(
            {
                "cluster_id": f"cluster-{idx + 1}",
                "cell": [lat_cell, lng_cell],
                "latitude": round(avg_lat, 6),
                "longitude": round(avg_lng, 6),
                "count": len(items),
                "categories": cat_counts,
                "statuses": status_counts,
                "report_ids": [r.id for r in items],
            }
        )
    clusters.sort(key=lambda c: c["count"], reverse=True)
    return clusters
