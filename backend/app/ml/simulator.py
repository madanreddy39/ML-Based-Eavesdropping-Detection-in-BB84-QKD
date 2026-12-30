"""
Test-data classifier & session sampler for the Quantum Network Simulator.

Uses the exact 15% stratified test split from `decoy_bb84_dataset.csv`
(matching logistic_regression.py) and partitions it into normal, eav,
noise, and eav+noise user request modes.
"""
import random
from pathlib import Path
from typing import Optional

import pandas as pd
from sklearn.model_selection import train_test_split

from app.core.config import (
    DATASET_PATH,
    HOLDOUT_SESSIONS_PATH,
    NOISE_CLASSES,
)


class ClassifiedTestSimulator:
    """Samples random sessions from the model's 15% test split, classified into
    user-requestable modes: normal, eav, noise, and eav+noise."""

    def __init__(self, dataset_path: Optional[Path] = None, seed: Optional[int] = None):
        dataset_path = dataset_path or DATASET_PATH
        source_path = dataset_path if dataset_path.exists() else HOLDOUT_SESSIONS_PATH
        full_df = pd.read_csv(source_path)

        if source_path == dataset_path and "label" in full_df.columns:
            _, temp_df = train_test_split(
                full_df,
                test_size=0.30,
                stratify=full_df["label"],
                random_state=42,
            )
            _, test_df = train_test_split(
                temp_df,
                test_size=0.50,
                stratify=temp_df["label"],
                random_state=42,
            )
            self._test_df = test_df.reset_index(drop=True)
        else:
            self._test_df = full_df.reset_index(drop=True)

        self._feature_cols = [
            c for c in self._test_df.columns if c not in ("label", "label_name")
        ]
        self._rng = random.Random(seed)

        self._normal_df = self._test_df[self._test_df["label_name"] == "normal"].reset_index(drop=True)
        self._eav_df = self._test_df[self._test_df["label_name"] == "gamma"].reset_index(drop=True)
        self._noise_df = self._test_df[self._test_df["label_name"].isin(NOISE_CLASSES)].reset_index(drop=True)
        self._noise_by_class = {
            cls: self._noise_df[self._noise_df["label_name"] == cls].reset_index(drop=True)
            for cls in sorted(NOISE_CLASSES)
            if (self._noise_df["label_name"] == cls).any()
        }

    def get_summary(self) -> dict:
        return {
            "total_test_sessions": len(self._test_df),
            "buckets": {
                "normal": len(self._normal_df),
                "eav": len(self._eav_df),
                "noise": len(self._noise_df),
                "eav+noise": min(len(self._eav_df), len(self._noise_df)),
            },
            "noise_classes": sorted(self._noise_by_class.keys()),
        }

    def _row_to_features(self, row: pd.Series) -> dict[str, float]:
        return {col: float(row[col]) for col in self._feature_cols}

    def _pick_random_row(self, df: pd.DataFrame) -> pd.Series:
        idx = self._rng.randrange(len(df))
        return df.iloc[idx]

    def sample_for_request(
        self,
        *,
        eav: bool = False,
        noise: bool = False,
        fault_class: Optional[str] = None,
    ) -> dict:
        """Select a random test session matching the user's Eav / Noise toggles.
        For eav+noise, blends a random gamma (eav) test row with a random noise
        test row so both eavesdropping and hardware noise signatures are present."""
        if fault_class and fault_class != "random" and fault_class not in self._noise_by_class:
            raise ValueError(
                f"Unknown fault_class '{fault_class}'. Expected one of {sorted(self._noise_by_class)}"
            )

        noise_pool = (
            self._noise_by_class[fault_class]
            if (noise and fault_class and fault_class != "random")
            else self._noise_df
        )

        if not eav and not noise:
            row = self._pick_random_row(self._normal_df)
            return {
                "request_mode": "normal",
                "features": self._row_to_features(row),
                "true_label": str(row["label_name"]),
                "noise_component": None,
            }

        if eav and not noise:
            row = self._pick_random_row(self._eav_df)
            return {
                "request_mode": "eav",
                "features": self._row_to_features(row),
                "true_label": str(row["label_name"]),
                "noise_component": None,
            }

        if not eav and noise:
            row = self._pick_random_row(noise_pool)
            label = str(row["label_name"])
            return {
                "request_mode": "noise",
                "features": self._row_to_features(row),
                "true_label": label,
                "noise_component": label,
            }

        eav_row = self._pick_random_row(self._eav_df)
        noise_row = self._pick_random_row(noise_pool)
        noise_label = str(noise_row["label_name"])
        blended_features = {
            col: float(0.5 * eav_row[col] + 0.5 * noise_row[col])
            for col in self._feature_cols
        }
        return {
            "request_mode": "eav+noise",
            "features": blended_features,
            "true_label": f"gamma+{noise_label}",
            "noise_component": noise_label,
        }


def extract_telemetry(features: dict[str, float]) -> dict[str, float]:
    """Pull key optical/QKD observables from the 83 features for simulation display."""
    keys = [
        "qber_zbasis_combined",
        "qber_xbasis_combined",
        "qber_zbasis_minus_xbasis",
        "error_rate_phi0Z_alice",
        "error_rate_phi1Z_alice",
        "error_rate_phi0X_alice",
        "error_rate_phi1X_alice",
        "error_asymmetry_zbasis_phi0Z_minus_phi1Z",
        "error_asymmetry_xbasis_phi0X_minus_phi1X",
        "detector0_detector1_ratio_signal",
        "detector0_detector1_ratio_decoy",
        "detector0_detector1_ratio_zbasis",
        "detector0_detector1_ratio_xbasis",
        "intensity_ratio_mean_all_state_pairs",
        "intensity_ratio_compression_factor",
        "signal_to_decoy_count_compression",
        "total_clicks_signal_intensity",
        "total_clicks_decoy_intensity",
        "total_click_deviation_from_expected",
        "gain_signal_intensity",
        "gain_decoy_intensity",
        "singlephoton_qber_upper_bound",
    ]
    return {k: float(features.get(k, 0.0)) for k in keys}
