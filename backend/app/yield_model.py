"""Random Forest crop-yield model, one per crop, trained on harvest seasons (Nov-Mar rainy season).

Needs REAL observed yields (district, crop, year, yield_t_ha) to be meaningful - see data/yields_template.csv.
A crop is only marked `validated` if the model beats a district-mean baseline on held-out SEASONS
(paired one-tailed t-test, Holm-adjusted across crops, as in the proposal, hypothesis HB)."""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupKFold

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
METRICS_PATH = MODEL_DIR / "yield_metrics.json"
SEASON_MONTHS = [11, 12, 1, 2, 3]
SEASON_FEATURES = ["rain_m11", "rain_m12", "rain_m1", "rain_m2", "rain_m3", "rain_total",
                   "temp_djf", "oni_dec", "lat", "lon"]


def season_features(clim: pd.DataFrame, oni: pd.DataFrame, season_year: int,
                    lat: float, lon: float) -> tuple[dict, int]:
    """Features for the season ending in March of `season_year`. Months not yet observed are filled with the
    district's long-term average, so the estimate sharpens as the season progresses.
    Returns (features, number_of_observed_months_out_of_5)."""
    c = clim.set_index("date")
    mean_rain = c["rain_mm"].groupby(c.index.month).mean()
    mean_temp = c["temp_c"].groupby(c.index.month).mean()
    f, observed, temps = {}, 0, []
    for m in SEASON_MONTHS:
        yr = season_year - 1 if m >= 11 else season_year
        d = pd.Timestamp(year=yr, month=m, day=1)
        if d in c.index:
            rain, temp, observed = c.at[d, "rain_mm"], c.at[d, "temp_c"], observed + 1
        else:
            rain, temp = mean_rain[m], mean_temp[m]
        f[f"rain_m{m}"] = float(rain)
        if m in (12, 1, 2):
            temps.append(float(temp))
    f["rain_total"] = sum(f[f"rain_m{m}"] for m in SEASON_MONTHS)
    f["temp_djf"] = float(np.mean(temps))
    o = oni.set_index("date")["oni"]
    f["oni_dec"] = float(o.get(pd.Timestamp(year=season_year - 1, month=12, day=1), o.iloc[-1]))
    f["lat"], f["lon"] = lat, lon
    return f, observed


def _rf() -> RandomForestRegressor:
    return RandomForestRegressor(n_estimators=300, min_samples_leaf=3, n_jobs=-1, random_state=42)


def _holm(p: dict[str, float]) -> dict[str, float]:
    items = sorted(p.items(), key=lambda kv: kv[1])
    m, adj, running = len(items), {}, 0.0
    for i, (k, v) in enumerate(items):
        running = max(running, min(1.0, (m - i) * v))
        adj[k] = running
    return adj


def build_training_table(yields: pd.DataFrame, climate: dict[str, pd.DataFrame], oni: pd.DataFrame,
                         districts: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, y in yields.iterrows():
        info = districts[districts["name"] == y["district"]]
        if info.empty or y["district"] not in climate:
            continue
        info = info.iloc[0]
        f, observed = season_features(climate[y["district"]], oni, int(y["year"]),
                                      info["lat"], info["lon"])
        if observed < len(SEASON_MONTHS):
            continue  # train only on complete seasons
        rows.append({**f, "district": y["district"], "crop": y["crop"], "year": int(y["year"]),
                     "yield_t_ha": float(y["yield_t_ha"])})
    return pd.DataFrame(rows)


def train(table: pd.DataFrame, synthetic: bool = False, min_rows: int = 40) -> dict:
    MODEL_DIR.mkdir(exist_ok=True)
    results, pvals = {}, {}
    for crop, d in table.groupby("crop"):
        if len(d) < min_rows or d["year"].nunique() < 6:
            results[crop] = {"validated": False, "note": f"not enough data ({len(d)} rows)"}
            continue
        d = d.reset_index(drop=True)
        rf_err, base_err, pred_all = np.zeros(len(d)), np.zeros(len(d)), np.zeros(len(d))
        for tr_i, te_i in GroupKFold(n_splits=min(5, d["year"].nunique())).split(d, groups=d["year"]):
            tr, te = d.iloc[tr_i], d.iloc[te_i]  # whole seasons held out together
            m = _rf().fit(tr[SEASON_FEATURES], tr["yield_t_ha"])
            pred = m.predict(te[SEASON_FEATURES])
            dist_mean = tr.groupby("district")["yield_t_ha"].mean()
            base = te["district"].map(dist_mean).fillna(tr["yield_t_ha"].mean()).to_numpy()
            pred_all[te_i], rf_err[te_i] = pred, np.abs(te["yield_t_ha"].to_numpy() - pred)
            base_err[te_i] = np.abs(te["yield_t_ha"].to_numpy() - base)
        t = stats.ttest_rel(base_err, rf_err, alternative="greater")  # H1: RF has lower error
        diff = base_err - rf_err
        results[crop] = {
            "n": int(len(d)), "mae_rf": round(float(rf_err.mean()), 3), "mae_baseline": round(float(base_err.mean()), 3),
            "rmse_rf": round(float(np.sqrt(mean_squared_error(d["yield_t_ha"], pred_all))), 3),
            "r2_rf": round(float(r2_score(d["yield_t_ha"], pred_all)), 3),
            "mean_error_reduction": round(float(diff.mean()), 3),
            "cohens_d": round(float(diff.mean() / diff.std(ddof=1)), 3) if diff.std(ddof=1) > 0 else None,
            "p_value": float(t.pvalue),
        }
        pvals[crop] = float(t.pvalue)
        joblib.dump({"model": _rf().fit(d[SEASON_FEATURES], d["yield_t_ha"]), "features": SEASON_FEATURES},
                    MODEL_DIR / f"yield_{crop}.joblib", compress=3)
    for crop, adj in _holm(pvals).items():
        results[crop]["p_adjusted_holm"] = round(adj, 4)
        results[crop]["validated"] = bool(adj < 0.05 and results[crop]["mae_rf"] < results[crop]["mae_baseline"]
                                          and not synthetic)  # synthetic data can never validate a model
    out = {"synthetic_data": synthetic, "crops": results}
    METRICS_PATH.write_text(json.dumps(out, indent=2))
    return out


def load(crop: str):
    path = MODEL_DIR / f"yield_{crop}.joblib"
    metrics = json.loads(METRICS_PATH.read_text()) if METRICS_PATH.exists() else {}
    if not path.exists():
        return None, metrics
    return joblib.load(path), metrics


def predict(bundle: dict, feats: dict) -> dict:
    X = pd.DataFrame([feats])[bundle["features"]]
    model = bundle["model"]
    trees = np.array([t.predict(X.to_numpy())[0] for t in model.estimators_])
    lo, hi = np.percentile(trees, [10, 90])
    return {"yield_t_ha": round(float(trees.mean()), 2), "range_10_90": [round(float(lo), 2), round(float(hi), 2)]}
