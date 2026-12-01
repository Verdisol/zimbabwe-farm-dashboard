"""Random Forest drought forecast: class of SPI-3 for 1, 2 and 3 months ahead, using SPI,
rainfall, temperature, water balance and ENSO (ONI). One pooled model per lead across districts."""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import balanced_accuracy_score, cohen_kappa_score

from .features import FEATURES, LEADS

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_PATH = MODEL_DIR / "drought_rf.joblib"
METRICS_PATH = MODEL_DIR / "drought_metrics.json"


def _rf() -> RandomForestClassifier:
    # kept small on purpose so the saved model fits comfortably on a free tier
    return RandomForestClassifier(n_estimators=150, min_samples_leaf=20, max_depth=12,
                                  class_weight="balanced_subsample", n_jobs=-1, random_state=42)


def _year_bootstrap_kappa(y: np.ndarray, p: np.ndarray, years: np.ndarray, n: int = 500) -> list[float]:
    """Bootstrap by whole years (months in a year are strongly dependent)."""
    rng = np.random.default_rng(0)
    uniq = np.unique(years)
    idx = {yr: np.where(years == yr)[0] for yr in uniq}
    ks = []
    for _ in range(n):
        pick = rng.choice(uniq, len(uniq))
        ii = np.concatenate([idx[yr] for yr in pick])
        ks.append(cohen_kappa_score(y[ii], p[ii], weights="linear"))
    return [round(float(v), 3) for v in np.percentile(ks, [2.5, 97.5])]


def train(frames: list[pd.DataFrame], split_year: int = 2015) -> dict:
    """frames: one build_features() table per district (with a 'district' column).
    Evaluates on years after split_year (time-based hold-out), then refits on everything."""
    data = pd.concat(frames)
    models, metrics = {}, {"split_year": split_year, "leads": {}}
    for lead in LEADS:
        tgt = f"y{lead}"
        d = data.dropna(subset=FEATURES + [tgt, "cls_now"])
        tr, te = d[d.index.year <= split_year], d[d.index.year > split_year]
        m = _rf().fit(tr[FEATURES], tr[tgt].astype(int))
        pred = m.predict(te[FEATURES])
        y = te[tgt].astype(int).to_numpy()
        persist = te["cls_now"].astype(int).to_numpy()  # baseline: "drought class stays as it is now"

        k_rf = cohen_kappa_score(y, pred, weights="linear")
        k_base = cohen_kappa_score(y, persist, weights="linear")
        ci = _year_bootstrap_kappa(y, pred, te.index.year.to_numpy())
        metrics["leads"][str(lead)] = {
            "n_train": int(len(tr)), "n_test": int(len(te)),
            "weighted_kappa": round(float(k_rf), 3), "kappa_95ci": ci,
            "baseline_persistence_kappa": round(float(k_base), 3),
            "balanced_accuracy": round(float(balanced_accuracy_score(y, pred)), 3),
            # honest rule: only call it validated if it beats persistence and the CI stays above it
            "validated": bool(k_rf > k_base and ci[0] > k_base),
        }
        models[lead] = _rf().fit(d[FEATURES], d[tgt].astype(int))  # final fit on all data

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump({"models": models, "features": FEATURES}, MODEL_PATH, compress=3)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    return metrics


def load():
    if not MODEL_PATH.exists():
        return None, {}
    bundle = joblib.load(MODEL_PATH)
    metrics = json.loads(METRICS_PATH.read_text()) if METRICS_PATH.exists() else {}
    return bundle["models"], metrics


def forecast(models: dict, row: pd.Series, last_date: pd.Timestamp) -> list[dict]:
    X = row[FEATURES].to_frame().T.astype(float)
    out = []
    for lead, mdl in models.items():
        proba = dict(zip(mdl.classes_.astype(int), mdl.predict_proba(X)[0]))
        out.append({
            "lead_months": int(lead),
            "target_month": (last_date + pd.DateOffset(months=int(lead))).strftime("%Y-%m"),
            "p_drought": round(float(proba.get(1, 0) + proba.get(2, 0)), 3),
            "p_severe": round(float(proba.get(2, 0)), 3),
            "most_likely_class": int(max(proba, key=proba.get)),
        })
    return sorted(out, key=lambda r: r["lead_months"])


def drought_window(fc: list[dict], hist_spells: list[int]) -> dict:
    """How long the drought window is expected to last: consecutive forecast months with
    P(drought) >= 0.5, plus how long past droughts in this district typically lasted."""
    n = 0
    for step in fc:
        if step["p_drought"] >= 0.5:
            n += 1
        else:
            break
    return {
        "forecast_months_at_least": n,
        "forecast_horizon_months": len(fc),
        "historical_median_months": float(np.median(hist_spells)) if hist_spells else None,
        "historical_longest_months": int(max(hist_spells)) if hist_spells else None,
    }
