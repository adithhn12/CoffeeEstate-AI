import os
import sys
from pathlib import Path
from fastapi.testclient import TestClient

# Ensure backend directory is in path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app
from app.database import Base, engine, SessionLocal
from app.models.analysis import ImageAnalysis
from app.services.vision_service import vision_service

backend_root = Path(__file__).resolve().parents[2]
client = TestClient(app)

def test_health_check_endpoint():
    """Verifies that /api/health returns 200 with database and model status."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["database_connected"] is True
    assert "model_status" in data
    assert "device" in data

def test_model_status_loads_trained_weights():
    """Verifies that vision service loads the Faster R-CNN checkpoint."""
    info = vision_service.get_model_status_info()
    assert info["weights_exist"] is True
    assert len(info["class_mappings"]) == 5
    assert "frcnn_best.pth" in info["weights_path"]
    assert info["detection_parameters"]["max_detections"] == 500
    assert info["detection_parameters"]["nms_iou_threshold"] == 0.55

def test_invalid_image_upload_handling():
    """Verifies that non-image or invalid uploads are rejected with 400 Bad Request."""
    fake_file = ("document.pdf", b"this is not an image", "application/pdf")
    res = client.post(
        "/api/analysis/upload",
        data={"confidence_threshold": 0.25},
        files={"files": fake_file}
    )
    assert res.status_code == 400
    assert "Unsupported file" in res.json()["detail"]

def test_maturity_interpretation_logic():
    """Verifies Phase 4 maturity denominator separation and variety-specific interpretation."""
    stage, notes = vision_service._interpret_maturity(
        red_pct=40.0,
        yellow_pct=13.3,
        green_pct=13.3,
        dark_brown_pct=0.0,
        low_vis_pct=33.3,
        evaluable_red_pct=60.0,
        evaluable_yellow_pct=20.0,
        evaluable_green_pct=20.0,
        evaluable_dark_brown_pct=0.0,
        evaluable_cherries=100,
        total_cherries=150,
        variety="Arabica (Selection 795)"
    )
    assert stage == "Optimal Harvest Window"
    assert "60.0% ripe red cherries among discernible fruit" in notes
    assert "Uncertainty Caution" in notes

def test_guest_history_is_empty():
    response = client.get("/api/analysis/history")
    assert response.status_code == 200
    assert response.json() == []


def test_upload_validation_and_cleanup(monkeypatch):
    from app.routes import analysis
    from app.config import settings

    before = set(settings.UPLOAD_DIR.rglob("*"))
    monkeypatch.setattr(analysis, "MAX_FILE_SIZE", 10)
    for payload, data, expected in [
        (b"x" * 11, {}, 400),
        (b"bad jpg", {}, 400),
        (b"x", {"analysis_mode": "unknown"}, 422),
        (b"x", {"confidence_threshold": "1.2"}, 422),
    ]:
        res = client.post("/api/analysis/upload", data=data,
                          files={"files": ("invalid.jpg", payload, "image/jpeg")})
        assert res.status_code == expected
        assert set(settings.UPLOAD_DIR.rglob("*")) == before


def test_class_agnostic_tile_fallback(monkeypatch):
    import torchvision.ops

    def unavailable(*args, **kwargs):
        raise RuntimeError("native ops unavailable")

    boxes = [[5, 5, 20, 20, .92, 3], [5, 5, 20, 20, .65, 4]]
    monkeypatch.setattr(torchvision.ops, "nms", unavailable)
    assert vision_service._reconcile_tile_duplicates(boxes, 50, 50) == boxes[:1]


def test_whole_plant_mode_and_tile_duplicate_reconciliation():
    """Verifies that whole-plant mode processes tiled patches, reconciles duplicates, and suppresses bounding boxes."""
    test_img = backend_root / "datasets/croppie_coffee/extracted/val/images/1687438155343.jpg"
    assert test_img.exists()

    with open(test_img, "rb") as f:
        res = client.post(
            "/api/analysis/upload",
            data={"confidence_threshold": 0.25, "analysis_mode": "whole_plant"},
            files={"files": ("canopy_test.jpg", f, "image/jpeg")}
        )

    assert res.status_code == 200
    data = res.json()
    assert data["analysis_mode"] == "whole_plant"
    assert "plant_ripeness_score" in data
    assert 0 <= data["plant_ripeness_score"] <= 100

    item = data["individual_results"][0]
    assert item["annotated_storage_path"] is None
    assert len(item["detections"]) == 0
    assert item["total_cherries"] >= 10
    assert item["tiles_processed"] >= 1
    assert item["quality_assessment"] is not None

def test_reconcile_tile_duplicates_direct():
    """Verifies that duplicate bounding boxes across overlapping tiles are reconciled via NMS."""
    boxes = [
        [100.0, 100.0, 150.0, 150.0, 0.85, 3],
        [102.0, 101.0, 151.0, 152.0, 0.72, 3],
        [300.0, 300.0, 350.0, 350.0, 0.91, 1],
    ]
    reconciled = vision_service._reconcile_tile_duplicates(boxes, width=640, height=640, iou_threshold=0.45)
    assert len(reconciled) == 2
    confs = [b[4] for b in reconciled]
    assert 0.85 in confs
    assert 0.91 in confs
    assert 0.72 not in confs

def test_whole_plant_insufficient_visual_detail_rejection():
    """Verifies that an image with insufficient visual detail in whole plant mode returns 400 Bad Request."""
    import cv2
    import numpy as np
    blank_img = np.full((640, 640, 3), (40, 120, 40), dtype=np.uint8)
    _, enc = cv2.imencode(".jpg", blank_img)
    blank_bytes = enc.tobytes()

    res = client.post(
        "/api/analysis/upload",
        data={"confidence_threshold": 0.25, "analysis_mode": "whole_plant"},
        files={"files": ("blank_plant.jpg", blank_bytes, "image/jpeg")}
    )
    assert res.status_code == 400
    assert "Insufficient visual detail" in res.json()["detail"]

def test_branch_conflicting_labels_count_once(monkeypatch):
    import numpy as np
    import torch

    def predict(_):
        return [{"boxes": torch.tensor([[5., 5., 20., 20.], [6., 5., 21., 20.], [30., 30., 40., 40.]]),
                 "scores": torch.tensor([.92, .74, .80]), "labels": torch.tensor([4, 5, 2])}]

    monkeypatch.setattr(vision_service, "_frcnn_model", predict)
    monkeypatch.setattr(vision_service, "_frcnn_device", "cpu")
    detections, counts = vision_service._run_frcnn_inference(
        np.zeros((50, 50, 3), dtype=np.uint8), 50, 50, .25)
    assert len(detections) == 2
    assert counts == {0: 0, 1: 1, 2: 0, 3: 1, 4: 0}

def test_missing_checkpoint_uses_colour_fallback(tmp_path, monkeypatch):
    from app.config import settings
    from app.services.vision_service import VisionService

    monkeypatch.setattr(settings, "DEFAULT_MODEL_PATH", str(tmp_path / "missing.pth"))
    monkeypatch.setattr(settings, "MODEL_WEIGHTS_DIR", tmp_path)
    info = VisionService().reload_model()
    assert not info["weights_exist"]
    assert info["model_version"] == "OpenCV-HSV-v1"
    assert info["active_architecture"] == "CV Heuristic"


def test_oversized_green_filter_keeps_confident_fruit(monkeypatch):
    import numpy as np
    import torch

    def predict(_):
        boxes = [[i*10,0,i*10+8,8] for i in range(6)]+[[0,15,30,45],[40,15,70,45]]
        return [dict(boxes=torch.tensor(boxes,dtype=torch.float32),labels=torch.tensor([4]*6+[2,2]),
                     scores=torch.tensor([.95]*6+[.69,.92]))]
    monkeypatch.setattr(vision_service,"_frcnn_model",predict)
    monkeypatch.setattr(vision_service,"_frcnn_device","cpu")
    _, counts=vision_service._run_frcnn_inference(np.zeros((80,80,3),dtype=np.uint8),80,80,.25)
    assert counts[1]==1 and counts[3]==6
