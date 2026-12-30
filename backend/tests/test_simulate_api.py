import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app


def test_summary_and_all_simulation_modes():
    client = TestClient(app)

    assert client.get("/health").json() == {"status": "ok"}

    summary_res = client.get("/simulate/test-summary")
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_test_sessions"] == 750
    assert summary["buckets"]["normal"] == 75
    assert summary["buckets"]["eav"] == 75
    assert summary["buckets"]["noise"] == 600
    assert len(summary["noise_classes"]) == 8

    # normal
    r_norm = client.post("/simulate", json={"eav": False, "noise": False})
    assert r_norm.status_code == 200
    d_norm = r_norm.json()
    assert d_norm["request_mode"] == "normal"
    assert d_norm["true_label"] == "normal"
    assert len(d_norm["class_probabilities"]) == 10

    # eav
    r_eav = client.post("/simulate", json={"eav": True, "noise": False})
    assert r_eav.status_code == 200
    d_eav = r_eav.json()
    assert d_eav["request_mode"] == "eav"
    assert d_eav["true_label"] == "gamma"

    # noise (every fault class)
    for fault in summary["noise_classes"]:
        r_noise = client.post(
            "/simulate",
            json={"eav": False, "noise": True, "fault_class": fault},
        )
        assert r_noise.status_code == 200
        d_noise = r_noise.json()
        assert d_noise["request_mode"] == "noise"
        assert d_noise["true_label"] == fault

    # eav + noise
    r_both = client.post("/simulate", json={"eav": True, "noise": True})
    assert r_both.status_code == 200
    d_both = r_both.json()
    assert d_both["request_mode"] == "eav+noise"
    assert d_both["true_label"].startswith("gamma+")
