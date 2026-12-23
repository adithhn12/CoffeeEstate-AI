from datetime import timezone
from app.models.operations import Worker, WorkerAttendance
from app.models.season import Season


def local_day(stamp):
    return stamp.replace(tzinfo=timezone.utc).astimezone().date()


def active_season(db, estate_id):
    return db.query(Season).filter_by(active_estate=estate_id).first()


def ripe_share(red, yellow, variety):
    return yellow if "yellow bourbon" in (variety or "").lower() else red


def maturity(red, yellow, variety):
    # Brown fruit is a separate quality risk, not a positive contribution.
    return round(yellow if "yellow bourbon" in (variety or "").lower() else red + yellow / 2)


def roster(db, estate_id, section_id, day):
    workers = (
        db.query(Worker)
        .filter_by(estate_id=estate_id, current_section_id=section_id, employment_status="active")
        .all()
    )
    marks = {
        m.worker_id: m.status
        for m in db.query(WorkerAttendance).filter_by(estate_id=estate_id, attendance_date=day)
    }
    absent = sum(marks.get(w.id) in ("absent", "leave") for w in workers)
    return dict(
        present=len(workers) - absent,
        absent=absent,
        unmarked=sum(w.id not in marks for w in workers),
        half_days=sum(marks.get(w.id) == "half_day" for w in workers),
    )


def check_start(db, estate, section, override, notes):
    """Apply the same assessment rules to planned and immediate season starts."""
    from fastapi import HTTPException
    from app.services.estate_service import enrich_section, get_or_create_settings

    season = active_season(db, estate.id)
    if not season:
        return
    if section.id in season.finished:
        raise HTTPException(409, "Reopen the section before picking.")
    if override:
        if not (notes or "").strip():
            raise HTTPException(409, "Document your field decision in the operation notes.")
        return
    cfg = get_or_create_settings(db, estate.user_id)
    status = enrich_section(
        db,
        section,
        estate.user_id,
        cfg.freshness_days_limit,
        cfg.due_soon_days,
        cfg.harvest_ready_threshold_pct,
    )
    if status["harvest_priority"] != "Ready for Harvest":
        raise HTTPException(
            409,
            status["harvest_priority"] + ". Confirm field conditions or document a manual exception.",
        )


def lock_estate(db, estate_id):
    """Acquire the estate write lock before reading balances or cycle state."""
    from app.models.estate import Estate

    db.query(Estate).filter_by(id=estate_id).update(
        {Estate.name: Estate.name}, synchronize_session=False
    )
