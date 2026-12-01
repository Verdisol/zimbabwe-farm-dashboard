"""Usage:
  python train.py drought
  python train.py yields --csv data/yields.csv      (real yields: district,crop,year,yield_t_ha)
  python train.py yields --synthetic               (pipeline demo only - can NEVER mark a model validated)
"""
import argparse
import time

import numpy as np
import pandas as pd

from app import drought_model, yield_model
from app.data import fetch_monthly_climate, fetch_oni, load_districts
from app.features import build_features


def load_climate(districts):
    out = {}
    for _, d in districts.iterrows():
        try:
            out[d["name"]] = fetch_monthly_climate(d["name"], d["lat"], d["lon"])
            print("fetched", d["name"])
        except Exception as e:  # keep going if one district fails
            print("FAILED", d["name"], e)
        time.sleep(1)  # be polite to the free Open-Meteo API
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("task", choices=["drought", "yields"])
    ap.add_argument("--csv")
    ap.add_argument("--synthetic", action="store_true")
    a = ap.parse_args()

    districts, oni = load_districts(), fetch_oni()
    climate = load_climate(districts)

    if a.task == "drought":
        frames = []
        for _, d in districts.iterrows():
            if d["name"] in climate:
                f = build_features(climate[d["name"]], oni, d["lat"], d["lon"])
                f["district"] = d["name"]
                frames.append(f)
        print(drought_model.train(frames))
        return

    if a.synthetic:
        rng = np.random.default_rng(1)
        rows = []
        for name, c in climate.items():
            for yr in range(1992, 2025):
                r = c[(c.date >= f"{yr-1}-11-01") & (c.date <= f"{yr}-03-01")]["rain_mm"].sum()
                rows.append({"district": name, "crop": "maize", "year": yr,
                             "yield_t_ha": max(0.1, 0.5 + r / 500 + rng.normal(0, 0.3))})
        yields = pd.DataFrame(rows)
    else:
        if not a.csv:
            raise SystemExit("Provide --csv with real observed yields (see data/yields_template.csv)")
        yields = pd.read_csv(a.csv)

    table = yield_model.build_training_table(yields, climate, oni, districts)
    print(yield_model.train(table, synthetic=a.synthetic))


if __name__ == "__main__":
    main()
