"""Season-scoped plans, picking tickets, wages, costs and cherry movement."""

from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.auth import get_current_user
from app.database import get_db
from app.models.estate import Section
from app.models.operations import HarvestDailyLog, HarvestOperation, Worker, WorkerAttendance
from app.models.season import Season, SeasonEntry
from app.routes.estates import _get_user_estate
from app.services.season import active_season, local_day, roster, lock_estate

router = APIRouter(prefix="/api/seasons", tags=["Harvest seasons"])


class Action(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, str_strip_whitespace=True, extra="forbid")
    kind: Literal[
        "open",
        "plan",
        "cancel",
        "done",
        "finish",
        "reopen",
        "close",
        "ticket",
        "approve",
        "pay",
        "expense",
        "lot",
        "dispatch",
        "void",
    ]
    season_id: Optional[int] = None
    section_id: Optional[int] = None
    ref: Optional[int] = None
    day: date = Field(default_factory=date.today)
    name: str = Field("", max_length=100)
    notes: str = Field("", max_length=500)
    target: float = Field(0, ge=0)
    rate: float = Field(0, ge=0)
    days: int = Field(1, ge=1, le=365)
    sample_goal: int = Field(3, ge=1, le=30)
    interval: int = Field(5, ge=1, le=30)
    people: int = Field(0, ge=0)
    worker_ids: list[int] = Field(default_factory=list, max_length=1000)
    kg: float = Field(0, ge=0, le=1e8)
    rejected: float = Field(0, ge=0, le=1e8)
    grade: str = Field("", max_length=60)
    method: Literal["daily", "piece", "bonus", "group"] = "piece"
    base: float = Field(0, ge=0, le=1e8)
    amount: float = Field(0, ge=0, le=1e8)


def require(ok, message):
    if not ok:
        raise HTTPException(409, message)


def cents(value):
    return int((Decimal(str(value)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def entries(db, season):
    return db.query(SeasonEntry).filter_by(season_id=season.id).order_by(SeasonEntry.id).all()


def season_logs(db, season):
    return (
        db.query(HarvestDailyLog)
        .join(HarvestOperation)
        .filter(
            HarvestOperation.estate_id == season.estate_id, HarvestOperation.created_at >= season.opened
        )
        .all()
    )


def overview(db, season, sections):
    rows = entries(db, season)
    logs = season_logs(db, season)
    result = []
    for sec in sections:
        items = [r for r in rows if r.section_id == sec.id and not r.data.get("void")]
        tickets = [r for r in items if r.kind == "ticket"]

        def total(kind, key):
            return round(sum(r.data[key] for r in items if r.kind == kind), 2)

        picked = round(sum(l.quantity_kg for l in logs if l.section_id == sec.id), 2)
        wages = sum(t.data["paise"] for t in tickets)
        paid = sum(t.data["paise"] for t in tickets if t.data["status"] == "paid")
        approved = sum(t.data["paise"] for t in tickets if t.data["status"] == "approved")
        costs = total("expense", "paise")
        collected, rejected = total("lot", "kg"), total("lot", "rejected")
        shipped = total("dispatch", "kg")
        result.append(
            dict(
                id=sec.id,
                name=sec.name,
                picked=picked,
                wages=wages / 100,
                paid=paid / 100,
                due=approved / 100,
                expenses=costs / 100,
                cost=(costs + wages) / 100,
                collected=collected,
                rejected=rejected,
                dispatched=shipped,
                stock=round(collected - rejected - shipped, 2),
                uncollected=round(picked - collected, 2),
            )
        )
    totals = {
        k: round(sum(s[k] for s in result), 2)
        for k in (
            "picked",
            "wages",
            "paid",
            "due",
            "expenses",
            "cost",
            "collected",
            "rejected",
            "dispatched",
            "stock",
            "uncollected",
        )
    }
    totals["per_kg"] = round(totals["cost"] / totals["picked"], 2) if totals["picked"] else None
    return dict(
        sections=result,
        totals=totals,
        logs=[
            dict(
                id=l.id,
                section_id=l.section_id,
                day=l.log_date,
                kg=l.quantity_kg,
                people=l.workers_present,
                hours=l.working_hours,
            )
            for l in logs
        ],
    )


@router.get("")
def workspace(user=Depends(get_current_user), db: Session = Depends(get_db)):
    estate = _get_user_estate(db, user)
    sections = db.query(Section).filter_by(estate_id=estate.id).all()
    workers = db.query(Worker).filter_by(estate_id=estate.id).all()
    seasons = db.query(Season).filter_by(estate_id=estate.id).order_by(Season.id.desc()).all()
    return dict(
        today=date.today(),
        workers=[
            dict(
                id=w.id,
                name=w.name,
                section_id=w.current_section_id,
                active=w.employment_status == "active",
            )
            for w in workers
        ],
        seasons=[
            dict(
                id=s.id,
                name=s.name,
                opened=local_day(s.opened),
                closed=local_day(s.closed) if s.closed else None,
                target=s.target,
                rate=s.rate,
                days=s.days,
                interval=s.interval,
                sample_goal=s.sample_goal,
                finished=s.finished,
                **(s.snapshot or overview(db, s, sections)),
                entries=[
                    dict(
                        id=r.id,
                        kind=r.kind,
                        day=r.day,
                        section_id=r.section_id,
                        recorded=r.recorded,
                        **r.data,
                    )
                    for r in entries(db, s)
                ],
            )
            for s in seasons
        ],
    )


@router.get("/roster/{section_id}")
def attendance(
    section_id: int, day: date, user=Depends(get_current_user), db: Session = Depends(get_db)
):
    estate = _get_user_estate(db, user)
    return roster(db, estate.id, section_id, day)


@router.post("")
def record(a: Action, user=Depends(get_current_user), db: Session = Depends(get_db)):
    estate = _get_user_estate(db, user)
    lock_estate(db, estate.id)
    s = active_season(db, estate.id)
    ops = (
        db.query(HarvestOperation)
        .filter_by(estate_id=estate.id)
        .filter(HarvestOperation.status != "completed")
        .all()
    )
    if a.kind == "open":
        require(not s and not ops, "Close the current season and finish outstanding operations first.")
        require(
            len(a.name) <= 80 and a.name and a.target > 0,
            "Enter a unique season name and a positive production target.",
        )
        db.add(
            Season(
                estate_id=estate.id,
                active_estate=estate.id,
                name=a.name,
                target=a.target,
                rate=a.rate,
                days=a.days,
                sample_goal=a.sample_goal,
                interval=a.interval,
            )
        )
    else:
        require(s and a.season_id == s.id, "Refresh the page and select the open season.")
        apply_action(db, s, a, ops)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That record already exists.")
    return {"ok": True}


def apply_action(db, s, a, ops):
    sections = db.query(Section).filter_by(estate_id=s.estate_id).all()
    ids = {sec.id for sec in sections}
    rows = entries(db, s)
    live = [r for r in rows if not r.data.get("void")]
    ref = next((r for r in live if r.id == a.ref), None)
    sid = a.section_id

    def add(data, key=None):
        db.add(
            SeasonEntry(
                season_id=s.id, kind=a.kind, section_id=sid, day=a.day, data=data, unique_key=key
            )
        )

    def update(**values):
        ref.data = {**ref.data, **values}

    if a.kind in ("approve", "pay", "done", "cancel", "void"):
        require(ref, "Select a current record.")
        if a.kind in ("approve", "pay"):
            required = "pending" if a.kind == "approve" else "approved"
            require(
                ref.kind == "ticket" and ref.data["status"] == required, "Review the wage status first."
            )
            update(
                status="approved" if required == "pending" else "paid",
                **{a.kind + "_at": datetime.utcnow().isoformat()},
            )
        elif a.kind == "void":
            require(
                a.notes and ref.kind in ("expense", "ticket", "lot", "dispatch"),
                "Enter a correction reason.",
            )
            require(ref.data.get("status") != "paid", "Paid entries are locked.")
            require(
                not any(r.kind == "dispatch" and r.data["lot"] == ref.id for r in live),
                "Reverse dispatches first.",
            )
            update(void=a.notes, void_at=datetime.utcnow().isoformat())
            ref.unique_key = None
        else:
            require(
                ref.kind == "plan" and ref.data["status"] == "scheduled", "Plan is no longer scheduled."
            )
            require(a.kind != "done" or ref.day <= date.today(), "Cannot complete a future plan.")
            update(status=a.kind)
        return

    if a.kind == "close":
        require(ids and ids.issubset(s.finished) and not ops, "Finish every section first.")
        require(
            all(r.data.get("status") not in ("pending", "approved", "scheduled") for r in live),
            "Resolve outstanding plans and wage tickets before closing.",
        )
        summary = overview(db, s, sections)
        if any(r.kind == "ticket" for r in live):
            for log in summary["logs"]:
                credited = sum(
                    cents(r.data["kg"])
                    for r in live
                    if r.kind == "ticket" and r.data["log"] == log["id"]
                )
                require(
                    credited == cents(log["kg"]),
                    f"Finish crediting all kilograms on log #{log['id']} before closing.",
                )
        require(
            not summary["totals"]["stock"] and not summary["totals"]["uncollected"],
            "Reconcile all picked and dispatched quantities before closing.",
        )
        s.snapshot = {**summary, "logs": [{**l, "day": str(l["day"])} for l in summary["logs"]]}
        s.closed = datetime.utcnow()
        s.active_estate = None
        return

    require(sid in ids, "Choose an estate section.")
    if a.kind == "reopen":
        s.finished = [x for x in s.finished if x != sid]
        return
    if a.kind == "finish":
        require(not any(o.section_id == sid for o in ops), "Complete the active picking cycle first.")
        require(
            not any(r.section_id == sid and r.data.get("status") == "scheduled" for r in live),
            "Resolve scheduled work first.",
        )
        s.finished = sorted(set(s.finished + [sid]))
        db.query(Worker).filter_by(estate_id=s.estate_id, current_section_id=sid).update(
            {"current_section_id": None}
        )
        return
    if a.kind == "plan":
        require(
            sid not in s.finished and a.day >= date.today() and a.name and a.people > 0,
            "Choose an open section, activity, date and crew.",
        )
        if a.ref:
            require(
                ref and ref.kind == "plan" and ref.data["status"] == "scheduled",
                "Select a scheduled plan.",
            )
            update(status="rescheduled")
        booked = sum(
            r.data["people"]
            for r in live
            if r.kind == "plan" and r.day == a.day and r.data["status"] == "scheduled"
        )
        unavailable = (
            db.query(WorkerAttendance.worker_id)
            .filter_by(estate_id=s.estate_id, attendance_date=a.day)
            .filter(WorkerAttendance.status.in_(["absent", "leave"]))
        )
        available = (
            db.query(Worker)
            .filter_by(estate_id=s.estate_id, employment_status="active")
            .filter(~Worker.id.in_(unavailable))
            .count()
        )
        require(
            booked + a.people <= available,
            f"Only {max(0, available - booked)} workers remain available on that date.",
        )
        add(dict(name=a.name, people=a.people, notes=a.notes, status="scheduled", previous=a.ref))
        return
    require(local_day(s.opened) <= a.day <= date.today(), "Use a date in the open season through today.")
    if a.kind == "expense":
        require(a.name and cents(a.amount) > 0, "Enter the expense category and amount.")
        add(dict(name=a.name, paise=cents(a.amount), notes=a.notes))
    elif a.kind == "ticket":
        log = next((l for l in season_logs(db, s) if l.id == a.ref and l.section_id == sid), None)
        require(log and a.day == log.log_date, "Select the corresponding harvest log.")
        workers = (
            db.query(Worker).filter_by(estate_id=s.estate_id).filter(Worker.id.in_(a.worker_ids)).all()
        )
        require(
            workers and len(workers) == len(a.worker_ids) and (a.method == "group" or len(workers) == 1),
            "Select one picker or a named group.",
        )
        absent = (
            db.query(WorkerAttendance)
            .filter_by(estate_id=s.estate_id, attendance_date=a.day)
            .filter(
                WorkerAttendance.worker_id.in_(a.worker_ids),
                WorkerAttendance.status.in_(["absent", "leave"]),
            )
            .first()
        )
        require(not absent, "A selected picker is marked absent or on leave.")
        prior = [r.data for r in live if r.kind == "ticket" and r.data["log"] == log.id]
        require(
            not any(set(t["worker_ids"]).intersection(a.worker_ids) for t in prior),
            "Picker already recorded on this log.",
        )
        require(
            sum(len(t["worker_ids"]) for t in prior) + len(workers) <= log.workers_present,
            "Too many pickers for this log.",
        )
        require(
            cents(a.kg) > 0
            and sum(cents(t["kg"]) for t in prior) + cents(a.kg) <= cents(log.quantity_kg),
            "Check the remaining log kilograms.",
        )
        if a.method in ("daily", "bonus", "group"):
            require(cents(a.base) > 0, "Enter the agreed base amount.")
        if a.method in ("piece", "bonus"):
            require(a.rate > 0, "Enter a positive rate per kilogram.")
        if a.method in ("daily", "bonus"):
            require(
                not any(
                    r.kind == "ticket"
                    and r.day == a.day
                    and r.data["method"] in ("daily", "bonus")
                    and set(a.worker_ids).intersection(r.data["worker_ids"])
                    for r in live
                ),
                "Daily base already recorded.",
            )
        kg = cents(a.kg) / 100
        pay = cents(a.base) if a.method in ("daily", "bonus", "group") else 0
        if a.method in ("piece", "bonus"):
            pay += cents(Decimal(str(kg)) * Decimal(str(a.rate)))
        require(pay > 0, "Enter a positive wage or rate.")
        add(
            dict(
                log=log.id,
                worker_ids=a.worker_ids,
                name=", ".join(w.name for w in workers),
                method=a.method,
                base=a.base,
                rate=a.rate,
                kg=kg,
                paise=pay,
                status="pending",
                notes=a.notes,
            )
        )
    elif a.kind == "lot":
        logs = [l for l in season_logs(db, s) if l.section_id == sid and l.log_date == a.day]
        free = sum(cents(l.quantity_kg) for l in logs) - sum(
            cents(r.data["kg"])
            for r in live
            if r.kind == "lot" and r.section_id == sid and r.day == a.day
        )
        require(
            a.name and a.grade and 0 < cents(a.kg) <= free and cents(a.rejected) <= cents(a.kg),
            f"Enter lot, grade and valid weights. Uncollected on this date: {free / 100:g} kg.",
        )
        add(
            dict(
                name=a.name,
                grade=a.grade,
                kg=cents(a.kg) / 100,
                rejected=cents(a.rejected) / 100,
                notes=a.notes,
            ),
            f"lot:{s.id}:{a.name.casefold()}",
        )
    elif a.kind == "dispatch":
        require(
            ref and ref.kind == "lot" and ref.section_id == sid and a.day >= ref.day and a.name,
            "Choose a lot, destination and valid date.",
        )
        shipped = sum(
            cents(r.data["kg"]) for r in live if r.kind == "dispatch" and r.data["lot"] == ref.id
        )
        free = cents(ref.data["kg"]) - cents(ref.data["rejected"]) - shipped
        require(0 < cents(a.kg) <= free, f"Only {free / 100:g} kg available in this lot.")
        add(dict(name=a.name, lot=ref.id, kg=cents(a.kg) / 100, notes=a.notes))
