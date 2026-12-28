"""Vercel entry point for the same-origin WaterWitch API."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "water_witch_back"))

from app import create_app

app = create_app(same_origin=True)
