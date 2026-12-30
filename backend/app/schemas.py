"""
API request/response schemas for the QKD ML Simulation API.
"""
from typing import Optional

from pydantic import BaseModel


class SimulateRequest(BaseModel):
    eav: bool = False
    noise: bool = False
    fault_class: Optional[str] = None


class SimulateResponse(BaseModel):
    session_number: int
    request_mode: str
    eav: bool
    noise: bool
    noise_component: Optional[str] = None
    true_label: str
    model_used: str
    predicted_class: str
    confidence: float
    gamma_probability: float
    is_threat: bool
    is_anomalous: bool
    recommendation: str
    class_probabilities: dict[str, float]
    telemetry: dict[str, float]
    features: dict[str, float]


class TestSummaryResponse(BaseModel):
    total_test_sessions: int
    buckets: dict[str, int]
    noise_classes: list[str]
    model_name: str
