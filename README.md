# Quantum Network Packet Tracer (BB84 QKD ML Simulator)

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Backend: FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg)
![Frontend: React + Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB.svg)
![ML: scikit-learn](https://img.shields.io/badge/ML-Logistic%20Regression-F7931E.svg)

Interactive Cisco Packet Tracer–style **Decoy-State BB84 Quantum Key Distribution (QKD)** network simulator backed by a local trained **Logistic Regression** ML API.

---

## Key Features

- **Packet Tracer Optical Topology**: Visualizes **ALICE-TX01** (Sender), **EVE-TAP01** (Eavesdropper), **BOB-RX01** (Receiver), and **ML APPLICATION** (Local LogReg Classifier).
- **Dynamic Eavesdropper Splice**: Toggling **Eav ON** physically patches `EVE-TAP01` into the fiber link between Alice and Bob (`Alice → Eve → Bob`).
- **Real-Time Photon & Classical Routing**: Animates BB84 qubit pulses (`|0⟩`, `|1⟩`, `|+⟩`, `|−⟩`, signal/decoy) and 83-feature classical telemetry packets, with distinct physical error simulations for all 10 ML output classes.
- **Glassmorphic User Dashboard**: Toggle `Eav` and `Noise` (`normal`, `eav`, `noise`, `eav+noise`), adjust flow speed, step through random test-split sessions, or stream automatically with live QBER & `γ`-probability telemetry charts.
- **Pure Local ML API**: Uses the pre-trained `backend/models/logistic_regression_model.joblib` and the 15% stratified test split (`750` sessions) from `backend/decoy_bb84_dataset.csv`.

---

## Project Structure

```text
.
├── .github/
│   ├── workflows/ci.yml              # GitHub Actions CI (pytest + eslint + vite build)
│   ├── ISSUE_TEMPLATE/               # Bug report & feature request templates
│   └── PULL_REQUEST_TEMPLATE.md
├── backend/
│   ├── app/
│   │   ├── api/simulate.py           # /simulate and /simulate/test-summary endpoints
│   │   ├── core/config.py            # Model registry and class mappings
│   │   ├── ml/
│   │   │   ├── scorer.py             # SessionScorer wrapper over joblib pipeline
│   │   │   └── simulator.py          # ClassifiedTestSimulator (normal/eav/noise/eav+noise)
│   │   ├── main.py                   # FastAPI app + CORS
│   │   └── schemas.py                # Pydantic request/response schemas
│   ├── data/
│   │   ├── feature_columns.json      # 83-feature contract
│   │   └── holdout_sessions.csv      # Fallback holdout sample
│   ├── models/
│   │   └── logistic_regression_model.joblib
│   ├── tests/
│   │   ├── test_logistic_regression.py
│   │   └── test_simulate_api.py
│   ├── decoy_bb84_dataset.csv        # 5,000-row labeled BB84 dataset
│   ├── logistic_regression.py        # Model training & stratified split definition
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/api.js                # Axios client (supports VITE_API_URL)
│   │   ├── components/simulator/
│   │   │   ├── faultSimMeta.js
│   │   │   ├── NetworkNodeCards.jsx
│   │   │   ├── QuantumCanvasStage.jsx
│   │   │   ├── TelemetrySparkChart.jsx
│   │   │   ├── topologyLayout.js
│   │   │   └── UserDashboardGlass.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   └── package.json
├── .editorconfig
├── .gitignore
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
└── SECURITY.md
```

---

## 10 Classified QKD Output Classes

| Class | Category | Physical Meaning |
| --- | --- | --- |
| `normal` | Normal | Clean quantum channel |
| `gamma` | Security Threat | Intercept-resend attack by Eve |
| `delta1` | Device Fault | Z-basis intensity modulator extinction error |
| `delta3` | Device Fault | X-basis intensity modulator extinction error |
| `theta1` | Device Fault | Phase drift on `φ0X` state |
| `theta2` | Device Fault | Phase drift on `φ1X` state |
| `lambda_` | Device Fault | Laser intensity fluctuation |
| `Pap` | Device Fault | Detector after-pulsing echo clicks |
| `tau_dt` | Device Fault | Detector dead-time signal pulse loss |
| `Delta_eta` | Device Fault | Detector `Det0` / `Det1` efficiency mismatch |

---

## Local Setup & Run

### 1. Backend (ML API)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Simulator UI)
```powershell
cd frontend
npm install
# Optional: copy .env.example to .env if changing backend URL
npm run dev
```

Open `http://localhost:5173/` at **100% browser zoom**.

---

## Verification & Testing

```powershell
# Backend API tests
cd backend
pytest tests/test_simulate_api.py -q

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```

---

## API Endpoints

- `GET /health` — Backend health check
- `GET /simulate/test-summary` — Classified test-data bucket counts and fault classes
- `POST /simulate` — Samples a random test session matching `{ "eav": bool, "noise": bool, "fault_class": str | null }` and scores it with the local model

---

## Contributing, Security & License

- See [CONTRIBUTING.md](CONTRIBUTING.md) for pull request and testing guidelines.
- See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community standards.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting and deployment hardening notes.
- Licensed under the [MIT License](LICENSE).
