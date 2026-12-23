import uuid
from fastapi.testclient import TestClient
from app.main import app
from app.services.season import ripe_share, maturity


def test_season_to_dispatch():
    c = TestClient(app)
    name = "farm" + uuid.uuid4().hex[:8]
    user = c.post(
        "/api/auth/register",
        json=dict(
            username=name,
            email=name + "@estate.test",
            password="password123",
            estate_name="Highlands",
            num_sections=1,
            total_workers=2,
            total_acres=3,
        ),
    )
    c.headers["Authorization"] = "Bearer " + user.json()["access_token"]
    url = "/api/seasons"

    def state():
        return c.get(url).json()["seasons"][0]

    assert c.post(url, json=dict(kind="open", name="Winter", target=100, rate=20)).is_success
    season = state()
    sid = season["sections"][0]["id"]

    def act(kind, status=200, **kwargs):
        result = c.post(url, json=dict(kind=kind, season_id=season["id"], section_id=sid, **kwargs))
        assert result.status_code == status, result.text

    act("plan", name="Picking", people=2)
    act("plan", 409, name="Scouting", people=1)
    act("plan", name="Hand picking", people=2, ref=state()["entries"][0]["id"])
    assert state()["entries"][0]["status"] == "rescheduled"
    act("done", ref=state()["entries"][-1]["id"])
    draft = c.post("/api/harvest/operations", json=dict(section_id=sid, start_immediately=False))
    assert draft.status_code == 201
    assert c.post(
        "/api/harvest/operations/" + str(draft.json()["id"]) + "/status", json={"status": "withdrawn"}
    ).is_success
    op = c.post(
        "/api/harvest/operations",
        json=dict(section_id=sid, manual_override=True, notes="Verified on site", expected_target_kg=50),
    )
    assert op.status_code == 201, op.text
    path = "/api/harvest/operations/" + str(op.json()["id"])
    act("finish", 409)
    log = dict(workers_present=2, quantity_kg=50, notes="Temporary crew assigned on location")
    assert c.post(path + "/logs", json=log).status_code == 201
    assert c.post(path + "/logs", json=log).status_code == 409
    workers = [w["id"] for w in c.get(url).json()["workers"]]
    log_id = state()["logs"][0]["id"]
    act("ticket", ref=log_id, method="piece", worker_ids=workers[:1], kg=30, rate=5)
    act("ticket", 409, ref=log_id, worker_ids=workers[1:], kg=25, rate=5)
    act("ticket", ref=log_id, method="daily", worker_ids=workers[1:], kg=20, base=120)
    act("expense", name="Transport", amount=30)
    act("lot", name="A1", grade="Ripe", kg=50, rejected=2)
    lot = state()["entries"][-1]["id"]
    act("dispatch", 409, ref=lot, name="Mill", kg=49)
    act("dispatch", ref=lot, name="Mill", kg=48)
    assert c.post(path + "/status", json={"status": "completed"}).is_success
    assert c.post(path + "/logs", json=log).status_code == 409
    assert c.delete(f"/api/harvest/logs/{log_id}").status_code == 409
    act("finish")
    act("close", 409)
    for ticket in state()["entries"]:
        if ticket["kind"] == "ticket":
            act("pay", 409, ref=ticket["id"])
            act("approve", ref=ticket["id"])
            act("pay", ref=ticket["id"])
            act("pay", 409, ref=ticket["id"])
    act("close")
    act("expense", 409, name="Late entry", amount=1)
    assert state()["totals"]["per_kg"] == 6
    assert state()["totals"]["paid"] == 270
    assert state()["totals"]["stock"] == 0
    assert c.post(url, json=dict(kind="open", name="Spring", target=200)).is_success
    assert state()["totals"]["picked"] == 0
    assert c.get(url).json()["seasons"][1]["totals"]["picked"] == 50


def test_variety_and_overripe_risk():
    assert ripe_share(10, 80, "Yellow Bourbon") == 80
    assert maturity(10, 80, "Yellow Bourbon") == 80
    assert maturity(10, 0, "Arabica") == 10


def test_sampling_staffing_and_post_pick_cutoff():
    from app.database import SessionLocal
    from app.models.analysis import ImageAnalysis
    from app.models.season import SamplePoint

    c = TestClient(app)
    name = "crop" + uuid.uuid4().hex[:8]
    u = c.post(
        "/api/auth/register",
        json=dict(
            username=name,
            email=name + "@estate.test",
            password="password123",
            estate_name="Slopes",
            num_sections=1,
            total_workers=8,
            total_acres=3,
        ),
    ).json()
    c.headers["Authorization"] = "Bearer " + u["access_token"]
    sec = c.get("/api/estates/current").json()["sections"][0]
    sid = sec["id"]
    assert c.post(
        "/api/seasons", json=dict(kind="open", name="Early", target=1000, rate=20, days=2, sample_goal=2)
    ).is_success

    def sample(session, point, red):
        with SessionLocal() as db:
            a = ImageAnalysis(
                user_id=u["user"]["id"],
                section_id=sid,
                estate_id=sec["estate_id"],
                session_id=session,
                original_filename="sample.jpg",
                storage_path="sample.jpg",
                total_cherries=100,
                red_count=red,
                green_count=100 - red,
            )
            db.add(a)
            db.flush()
            if point:
                db.add(SamplePoint(analysis_id=a.id, location=point))
            db.commit()

    def plan():
        return c.post("/api/labour/recommend", json={}).json()

    sample("one", None, 90)
    assert not plan()["sections"][0]["eligible"]
    sample("another-upload", None, 80)
    assert plan()["sections"][0]["ripe_pct"] == 85
    op = c.post(
        "/api/harvest/operations",
        json=dict(section_id=sid, start_immediately=False, expected_target_kg=90),
    )
    assert op.status_code == 201, op.text
    assert plan()["total_recommended_workers"] == 3
    assert plan()["unallocated_workers"] == 5
    assert c.post(
        "/api/labour/confirm",
        json=dict(allocations=[dict(section_id=sid, assigned_workers=3)], apply_to_workers=True),
    ).is_success
    path = "/api/harvest/operations/" + str(op.json()["id"])
    assert c.post(path + "/status", json=dict(status="in_progress")).is_success
    assert c.post(path + "/logs", json=dict(workers_present=3, quantity_kg=90)).is_success
    assert not plan()["sections"][0]["eligible"]
    assert c.post(path + "/status", json=dict(status="completed")).is_success
    assert c.get("/api/estates/current").json()["sections"][0]["latest_analysis"] is None
    sample("two", "North", 10)
    sample("two", "South", 20)
    assert plan()["sections"][0]["ripe_pct"] == 15
    assert not plan()["sections"][0]["eligible"]
