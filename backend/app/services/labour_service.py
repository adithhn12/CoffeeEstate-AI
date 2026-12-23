import math
from app.services.season import active_season
from app.models.operations import HarvestDailyLog
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session

from app.models.estate import Estate, Section
from app.services.estate_service import (
    get_or_create_settings,
    enrich_section,
    get_available_worker_count,
)


def _largest_remainder_allocate(scores: List[float], total_workers: int) -> List[int]:
    if total_workers <= 0 or not scores:
        return [0] * len(scores)
    total_score = sum(scores)
    if total_score <= 0:
        return [0] * len(scores)

    exact = [(s / total_score) * total_workers for s in scores]
    floors = [int(x) for x in exact]
    remainders = [(exact[i] - floors[i], i) for i in range(len(scores))]
    remaining = total_workers - sum(floors)

    remainders.sort(key=lambda pair: (-pair[0], pair[1]))
    for k in range(remaining):
        _, idx = remainders[k]
        floors[idx] += 1

    return floors


def generate_labour_recommendation(
    db: Session,
    estate: Estate,
    user_id: int,
    allow_outdated_override: bool = False,
    override_reason: Optional[str] = None,
) -> Dict[str, Any]:
    """Allocate by remaining work and recent productivity, with acreage as fallback."""
    cfg = get_or_create_settings(db, user_id)
    ready_thresh = getattr(cfg, "harvest_ready_threshold_pct", 65.0) or 65.0
    sections = db.query(Section).filter(Section.estate_id == estate.id).order_by(Section.id).all()
    worker_stats = get_available_worker_count(db, estate)
    available_workers = worker_stats["available_workers"]

    enriched = [
        enrich_section(db, s, user_id, cfg.freshness_days_limit, cfg.due_soon_days, ready_thresh)
        for s in sections
    ]

    known_acres = [s["area_acres"] for s in enriched if s["area_acres"] is not None and s["area_acres"] > 0]
    fallback_acres = (sum(known_acres) / len(known_acres)) if known_acres else (
        (estate.total_acres / len(enriched)) if enriched and estate.total_acres else 1.0
    )

    warnings: List[str] = []
    outdated_names = [s["name"] for s in enriched if s["freshness_status"] == "Outdated"]
    unanalyzed_names = [s["name"] for s in enriched if s["freshness_status"] == "Not Analysed"]
    reanalysis_names = [
        s["name"] for s in enriched
        if s.get("active_operation") and s["active_operation"]["status"] == "completed" and s["active_operation"]["needs_reanalysis"]
    ]

    if unanalyzed_names:
        warnings.append(
            f"Unanalyzed sections excluded ({len(unanalyzed_names)}): {', '.join(unanalyzed_names)}."
        )
    if reanalysis_names:
        warnings.append(
            f"Completed harvest sections awaiting re-analysis ({len(reanalysis_names)}): {', '.join(reanalysis_names)}. "
            "Upload fresh post-harvest photos to assess remaining cherries before reallocating workers there."
        )
    if outdated_names and not allow_outdated_override:
        warnings.append(
            f"Outdated sections excluded ({len(outdated_names)}): {', '.join(outdated_names)} "
            f"(older than {cfg.freshness_days_limit} days). Re-analyze or enable explicit admin override."
        )
    elif outdated_names and allow_outdated_override:
        warnings.append(
            f"Admin override active: Outdated sections ({', '.join(outdated_names)}) included using historical data."
        )

    eligible_indices: List[int] = []
    season = active_season(db, estate.id)
    logs = db.query(HarvestDailyLog).filter_by(estate_id=estate.id).all()
    limits = []
    scores: List[float] = []
    rows: List[Dict[str, Any]] = []

    for idx, s in enumerate(enriched):
        la = s["latest_analysis"]
        op = s.get("active_operation")
        op_status = op["status"] if op else "none"
        freshness = s["freshness_status"]
        eff_acres = s["area_acres"] if (s["area_acres"] is not None and s["area_acres"] > 0) else fallback_acres
        acreage_note = f"{eff_acres:.1f} ac" if s["area_acres"] else f"~{eff_acres:.1f} ac (est.)"

        base_row = {
            "section_id": s["id"],
            "section_name": s["name"],
            "section_code": s["section_code"],
            "area_acres": s["area_acres"],
            "effective_acres": round(eff_acres, 2),
            "ripe_pct": la["ripe_pct"] if la else 0.0,
            "semi_ripe_pct": la["semi_pct"] if la else 0.0,
            "unripe_pct": la["green_pct"] if la else 0.0,
            "overripe_pct": la["dark_brown_pct"] if la else 0.0,
            "freshness_status": freshness,
            "harvest_priority": s["harvest_priority"],
            "harvest_status": op_status,
            "workflow_stage": s["workflow_stage"],
            "actual_harvested_kg": op["actual_harvested_kg"] if op else 0.0,
            "remaining_kg": op["remaining_kg"] if op else None,
            "eligible": False,
            "workload_score": 0.0,
            "recommended_workers": 0,
            "current_assigned_workers": s["assigned_workers"],
            "move_delta": -s["assigned_workers"],
            "explanation": "",
        }

        if la is None:
            base_row["explanation"] = "Excluded: No ripeness analysis available yet. Upload images first."
            rows.append(base_row)
            continue

        if op and op["status"] == "completed" and op["needs_reanalysis"]:
            base_row["explanation"] = (
                f"Harvesting completed ({op['actual_harvested_kg']} kg). "
                "Re-analyze section with fresh photos before allocating more workers."
            )
            rows.append(base_row)
            continue

        if freshness == "Outdated" and not allow_outdated_override:
            base_row["explanation"] = (
                f"Excluded: Latest analysis is {s['days_since_analysis']} days old "
                f"(limit {cfg.freshness_days_limit}d). Fresh analysis required."
            )
            rows.append(base_row)
            continue

        ripe_p = la["ripe_pct"]
        overripe_p = la["dark_brown_pct"]
        reason = None
        if s["finished"] or op_status == "paused":
            reason = "Section finished or picking paused."
        elif op and op_status!="completed" and op["remaining_kg"] == 0:
            reason = "Target reached. Review and complete this cycle."
        elif season and la["image_count"] < season.sample_goal and op_status!="in_progress":
            reason = f"Upload more section photos for automatic allocation ({la['image_count']}/{season.sample_goal} photos)."
        elif op_status!="in_progress" and overripe_p>=15:
            reason = "Inspect overripe fruit before assigning a picking crew."
        elif op_status!="in_progress" and ripe_p < ready_thresh:
            reason = "Below the picking threshold. Check fruit quality before selective picking."
        if reason:
            base_row["explanation"] = reason
            rows.append(base_row)
            continue

        previous = [log for log in logs if log.section_id == s["id"] and log.workers_present]
        days = sum(log.workers_present for log in previous)
        rate = (season.rate if season else 0) or (sum(log.quantity_kg for log in previous)/days if days else 0)
        remaining = op["remaining_kg"] if op and op_status!="completed" else None
        limit = available_workers
        remaining_note = ", acreage estimate (no quantity or productivity)"
        if rate and remaining:
            horizon = season.days if season else 1
            limit = math.ceil(remaining/(rate*horizon))
            remaining_note = f", {remaining:g} kg / {rate:.1f} kg per worker-day over {horizon} days, need {limit}"
        limits.append(limit)
        workload_score = round((limit if rate and remaining else eff_acres) * max(0.01, ripe_p / 100), 3)
        eligible_indices.append(idx)
        scores.append(workload_score)

        override_tag = " [Outdated Override]" if freshness == "Outdated" else ""
        base_row["eligible"] = True
        base_row["workload_score"] = workload_score
        base_row["explanation"] = (
            f"Included{override_tag}: {acreage_note}, {ripe_p:.1f}% ripe"
            f"{f', {overripe_p:.1f}% overripe' if overripe_p >= 10 else ''}"
            f"{remaining_note} → workload {workload_score:.2f}."
        )
        rows.append(base_row)

    insufficient_data = len(eligible_indices) == 0
    if insufficient_data:
        warnings.append(
            "Insufficient eligible sections for labour allocation. Analyze sections or clear re-analysis requirements."
        )
    elif available_workers == 0:
        warnings.append("No available/present workers found.")
    else:
        allocs = [0] * len(scores)
        while sum(allocs) < available_workers:
            weights = [v if allocs[i]<limits[i] else 0 for i,v in enumerate(scores)]
            if not sum(weights):
                break
            proposed = _largest_remainder_allocate(weights, available_workers-sum(allocs))
            allocs = [min(cap,n+extra) for cap,n,extra in zip(limits,allocs,proposed)]
        for pos, row_idx in enumerate(eligible_indices):
            rows[row_idx]["recommended_workers"] = allocs[pos]

    # Compute movement delta & reallocation guidance
    for r in rows:
        delta = r["recommended_workers"] - r["current_assigned_workers"]
        r["move_delta"] = delta
        if delta > 0:
            r["explanation"] += f" Reallocate +{delta} worker(s) here."
        elif delta < 0:
            r["explanation"] += f" Release {abs(delta)} worker(s) for higher-priority sections."

    total_recommended = sum(r["recommended_workers"] for r in rows)

    return {
        "estate_id": estate.id,
        "estate_name": estate.name,
        "available_workers": available_workers,
        "total_recommended_workers": total_recommended,
        "unallocated_workers": max(0, available_workers - total_recommended),
        "eligible_sections_count": len(eligible_indices),
        "total_sections_count": len(enriched),
        "insufficient_data": insufficient_data,
        "allow_outdated_override": allow_outdated_override,
        "override_reason": override_reason,
        "freshness_days_limit": cfg.freshness_days_limit,
        "algorithm_note": "Allocation uses ripe share and remaining kg per worker-day, capped at crew need. Acreage is a fallback when quantity or productivity is missing.",
        "warnings": warnings,
        "sections": rows,
    }
