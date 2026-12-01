import os
from datetime import datetime, timezone
from functools import lru_cache

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import drought_model, yield_model
from .advisory import drought_advice
from .data import fetch_monthly_climate, fetch_oni, load_districts
from .features import CLASS_NAMES, FEATURES, build_features, drought_class, enso_phase, spell_lengths

app = FastAPI(title="Climate-Smart Advisory API")

# Set ALLOWED_ORIGINS on Render, e.g. "https://your-app.vercel.app,http://localhost:3000"
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["*"])


@lru_cache
def _districts() -> pd.DataFrame:
    return load_districts()


@lru_cache
def _drought_models():
    return drought_model.load()


def _district(name: str, lat: float | None = None, lng: float | None = None) -> pd.Series:
    """A known district by name, or any point given as ?lat=&lng= (e.g. a ward saved in the dashboard)."""
    if lat is not None and lng is not None:
        if not (-23 <= lat <= -15 and 24 <= lng <= 34):
            raise HTTPException(400, "Coordinates are outside Zimbabwe")
        return pd.Series({"name": f"pt_{lat:.2f}_{lng:.2f}", "label": name, "lat": lat, "lon": lng})
    d = _districts()
    hit = d[d["name"].str.lower() == name.lower()]
    if hit.empty:
        raise HTTPException(404, f"Unknown district '{name}'. Send ?lat=&lng= instead.")
    row = hit.iloc[0].copy()
    row["label"] = row["name"]
    return row


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/districts")
def districts():
    return _districts().to_dict(orient="records")


@app.get("/api/enso")
def enso():
    oni = fetch_oni().dropna().iloc[-1]
    return {"oni": round(float(oni["oni"]), 2), "phase": enso_phase(float(oni["oni"])),
            "as_of": oni["date"].strftime("%Y-%m"), "source": "NOAA CPC Oceanic Nino Index",
            "retrieved_at": _now()}


@app.get("/api/drought/{district}")
def drought(district: str, lat: float | None = None, lng: float | None = None):
    models, metrics = _drought_models()
    if not models:
        raise HTTPException(503, "Drought model not trained yet. Run: python train.py drought")
    d = _district(district, lat, lng)
    clim = fetch_monthly_climate(d["name"], d["lat"], d["lon"])
    oni = fetch_oni()
    feats = build_features(clim, oni, d["lat"], d["lon"])
    ready = feats.dropna(subset=FEATURES)
    if ready.empty:
        raise HTTPException(502, "Not enough climate data to compute features")
    row, last_date = ready.iloc[-1], ready.index[-1]

    fc = drought_model.forecast(models, row, last_date)
    phase = enso_phase(float(row["oni"]))
    spells = spell_lengths(feats["cls_now"])
    lead_metrics = metrics.get("leads", {})
    for f in fc:
        f["validated"] = lead_metrics.get(str(f["lead_months"]), {}).get("validated", False)
    return {
        "district": d["label"], "data_as_of": last_date.strftime("%Y-%m"),
        "current": {"spi3": round(float(row["spi3"]), 2), "class": CLASS_NAMES[int(row["cls_now"])]},
        "enso": {"oni": round(float(row["oni"]), 2), "phase": phase},
        "forecast": fc,
        "drought_window": drought_model.drought_window(fc, spells),
        "advice": drought_advice(fc, phase),
        "model_metrics": lead_metrics,
        "retrieved_at": _now(),
        "notes": ["Probabilities, not certainties. District-centre data may not match your farm."],
    }


@app.get("/api/yield/{district}/{crop}")
def crop_yield(district: str, crop: str, lat: float | None = None, lng: float | None = None):
    bundle, metrics = yield_model.load(crop.lower())
    if bundle is None:
        raise HTTPException(404, f"No yield model for '{crop}'")
    m = metrics.get("crops", {}).get(crop.lower(), {})
    if not m.get("validated"):
        # proposal rule: no yield estimate is shown unless the model has been validated on real data
        return {"district": district, "crop": crop, "validated": False, "estimate": None,
                "message": "Yield model not validated for this crop yet. Showing rule-based advice only."}
    d = _district(district, lat, lng)
    clim = fetch_monthly_climate(d["name"], d["lat"], d["lon"])
    today = pd.Timestamp.today()
    season_year = today.year if today.month <= 6 else today.year + 1
    feats, observed = yield_model.season_features(clim, fetch_oni(), season_year, d["lat"], d["lon"])
    return {
        "district": d["label"], "crop": crop.lower(), "validated": True,
        "season_harvest_year": season_year, "season_months_observed": f"{observed} of 5",
        "estimate": yield_model.predict(bundle, feats),
        "model_metrics": m, "retrieved_at": _now(),
        "notes": ["Estimate sharpens as the season progresses; unobserved months use long-term averages."],
    }
