"""
QKD ML Simulation API endpoints.

Selects a random session from the classified test split (normal, eav, noise,
or eav+noise) matching the user's Eav/Noise toggles and scores it with the
local trained Logistic Regression model.
"""
from functools import lru_cache
from itertools import count

from fastapi import APIRouter, HTTPException

from app.core.config import DEFAULT_MODEL_NAME
from app.ml.scorer import SessionScorer
from app.ml.simulator import ClassifiedTestSimulator, extract_telemetry
from app.schemas import SimulateRequest, SimulateResponse, TestSummaryResponse

router = APIRouter(prefix="/simulate", tags=["simulate"])
_session_counter = count(1)


@lru_cache(maxsize=1)
def get_scorer() -> SessionScorer:
    return SessionScorer(model_name=DEFAULT_MODEL_NAME)


@lru_cache(maxsize=1)
def get_test_simulator() -> ClassifiedTestSimulator:
    return ClassifiedTestSimulator()


@router.get("/test-summary", response_model=TestSummaryResponse)
def get_test_summary() -> TestSummaryResponse:
    sim = get_test_simulator()
    summary = sim.get_summary()
    return TestSummaryResponse(
        total_test_sessions=summary["total_test_sessions"],
        buckets=summary["buckets"],
        noise_classes=summary["noise_classes"],
        model_name=DEFAULT_MODEL_NAME,
    )


@router.post("", response_model=SimulateResponse)
def run_simulation(payload: SimulateRequest) -> SimulateResponse:
    sim = get_test_simulator()
    scorer = get_scorer()

    try:
        sample = sim.sample_for_request(
            eav=payload.eav,
            noise=payload.noise,
            fault_class=payload.fault_class,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    scored = scorer.score_row(sample["features"])
    telemetry = extract_telemetry(sample["features"])

    return SimulateResponse(
        session_number=next(_session_counter),
        request_mode=sample["request_mode"],
        eav=payload.eav,
        noise=payload.noise,
        noise_component=sample["noise_component"],
        true_label=sample["true_label"],
        model_used=scored["model_used"],
        predicted_class=scored["predicted_class"],
        confidence=scored["confidence"],
        gamma_probability=scored["gamma_probability"],
        is_threat=scored["is_threat"],
        is_anomalous=scored["is_anomalous"],
        recommendation=scored["recommendation"],
        class_probabilities=scored["class_probabilities"],
        telemetry=telemetry,
        features=scored["features"],
    )
