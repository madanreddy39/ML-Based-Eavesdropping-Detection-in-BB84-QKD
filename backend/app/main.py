"""
FastAPI ML API entry point for the Quantum Network Simulator.

Run with:
    uvicorn app.main:app --reload --port 8000
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import simulate

app = FastAPI(
    title="QKD ML Simulation API",
    description="Local trained ML inference API for the BB84 Quantum Network Simulator.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(simulate.router)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
