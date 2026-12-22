# Coffee Estate AI — Cherry Ripeness Analysis & AI Model Status

**Coffee Estate AI** is a specialized computer vision application engineered for coffee plantations. The system provides real-time detection of coffee cherries, maturity classification across 5 developmental stages, harvesting recommendations, and live model diagnostics.

---

## 1. System Architecture

```text
CoffeeEstateAI/
├── backend/                        # FastAPI Backend
│   ├── app/
│   │   ├── config.py               # Paths, upload directories & configuration
│   │   ├── database.py             # SQLite engine & SQLAlchemy ORM
│   │   ├── database_migrations.py  # Safe column & schema migrations
│   │   ├── main.py                 # FastAPI application, CORS, static image mounts
│   │   ├── models/                 # SQLAlchemy database models
│   │   │   ├── estate.py           # Estate & Section models
│   │   │   └── analysis.py         # ImageAnalysis model
│   │   ├── schemas/                # Pydantic validation schemas
│   │   │   └── analysis.py         # ImageAnalysis, BatchAnalysis & ModelStatus schemas
│   │   ├── services/
│   │   │   ├── vision_service.py   # Faster R-CNN inference & maturity interpreter
│   │   │   └── sample_data.py      # Initial demonstration seed data
│   │   └── routes/                 # REST API Endpoints
│   │       ├── health.py           # Health & GPU status (/api/health)
│   │       └── analysis.py         # Image upload, history & model status (/api/analysis)
│   ├── requirements.txt            # Python dependencies
│   └── tests/
│       ├── run_tests.py            # Automated Unit Test Suite
│       └── test_backend.py         # Backend test cases
├── frontend/                       # React 18 + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── api/client.ts           # Clean typed API Client
│   │   ├── components/Layout.tsx   # Responsive Sidebar & Mobile Navigation
│   │   ├── pages/
│   │   │   ├── RipenessAnalysis.tsx# Coffee Cherry Ripeness Analysis & History
│   │   │   └── SettingsModel.tsx   # Model Information & Class Definitions
│   │   └── types/index.ts          # TypeScript Model Interfaces
├── ml/
│   ├── weights/
│   │   └── frcnn_best.pth          # Coffee cherry detector weights
│   ├── train_frcnn.py               # Faster R-CNN Training Script
│   └── evaluate_frcnn.py           # Model Validation & Evaluation Script
├── scripts/
│   └── verify_regression.py        # Prediction regression verification against baseline
├── baseline_regression_sample.json # Canonical baseline prediction sample
└── README.md                       # Documentation
```

---

## 2. Core Functional Modules

### A. Coffee Cherry Ripeness Analysis
* **Modular Faster R-CNN Vision Pipeline**: Detects coffee cherries from branch photographs with color-coded bounding boxes.
* **5 Biological Cherry Classes**:
  * `0`: Dark Brown Cherry (Overripe / dried fruit)
  * `1`: Green Cherry (Unripe fruit)
  * `2`: Low Visibility / Unsure (Occluded fruit; excluded from denominator)
  * `3`: Red Cherry (Prime ripe fruit)
  * `4`: Yellow Cherry (Semi-ripe / turning fruit)
* **Comprehensive Metrics**: Exact cherry counts, evaluable ripeness percentages, confidence scores, and maturity stage classification.
* **Actionable Harvesting Recommendations**: Guidance on selective picking, fly picking, processing route (washed vs natural), and pulping timelines.
* **Analysis History**: View recent checks with zooming inspection and safe individual record deletion.

### B. Model Diagnostics & Information
* **Verified Model Details**: Architecture, model tag, training dataset source, and dataset split.
* **Biological Class Definitions**: Detailed explanations for each cherry category and its processing significance.
* **Hardware & Runtime Status**: Live detection of CUDA GPU acceleration or CPU execution.

---

## 3. Quick Start Guide

### Step 1: Backend Setup (FastAPI)

```bash
# In the backend directory:
cd backend

# Install Python dependencies:
pip install -r requirements.txt

# Start the FastAPI backend server:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```
* Interactive Swagger API documentation: `http://127.0.0.1:8001/docs`
* Health check: `http://127.0.0.1:8001/api/health`

### Step 2: Frontend Setup (React + Vite)

```bash
# In a separate terminal, from the frontend directory:
cd frontend

# Install Node dependencies:
npm install

# Start the Vite development server:
npm run dev
```
* Open `http://localhost:5173` in your browser.

---

## 4. Verification & Testing

### Backend tests
From the repository root, install the development dependencies and run both smoke and integration tests. The runner uses a temporary SQLite database and upload directory. The complete integration suite requires the Croppie extraction under `datasets/croppie_coffee/extracted` and the trained checkpoints in `ml/weights`. These assets are not included in Git.

```bash
python -m pip install -r backend/requirements-dev.txt
python backend/tests/run_tests.py
```

### Branch detection comparison
Faster R-CNN takes priority when its checkpoint loads. The v2.1 branch pipeline applies cross-class suppression at IoU 0.50 after model prediction. Reproduce the [filter comparison](evaluation/BRANCH_FILTERS.md) with the same dataset and `ml/weights/frcnn_best.pth`.

```bash
python evaluation/compare_filters.py
```

Run `python scripts/verify_regression.py` against the local API on port 8001 to compare the sample with the Faster R-CNN v2.1 baseline.

### Frontend Type Check & Build
Validate TypeScript definitions and compile the production build:
```bash
cd frontend
npm run build
```
