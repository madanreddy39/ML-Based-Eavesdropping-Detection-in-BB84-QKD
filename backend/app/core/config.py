"""
Configuration for the QKD ML Simulation API.
"""
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent

MODELS_DIR = BACKEND_DIR / "models"
DATA_DIR = BACKEND_DIR / "data"
DATASET_PATH = BACKEND_DIR / "decoy_bb84_dataset.csv"
HOLDOUT_SESSIONS_PATH = DATA_DIR / "holdout_sessions.csv"
FEATURE_COLUMNS_PATH = DATA_DIR / "feature_columns.json"

DEFAULT_MODEL_NAME = "logistic_regression"

MODEL_REGISTRY = {
    "logistic_regression": {
        "file": "logistic_regression_model.joblib",
        "is_pipeline": True,
        "reported_accuracy": 0.82,
    },
}

CLASS_NAMES = [
    "normal",
    "delta1",
    "delta3",
    "theta1",
    "theta2",
    "lambda_",
    "Pap",
    "tau_dt",
    "Delta_eta",
    "gamma",
]

THREAT_CLASSES = {"gamma"}
NOISE_CLASSES = {
    "delta1",
    "delta3",
    "theta1",
    "theta2",
    "lambda_",
    "Pap",
    "tau_dt",
    "Delta_eta",
}
