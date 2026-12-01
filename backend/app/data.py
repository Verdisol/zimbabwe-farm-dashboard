"""Data access: Open-Meteo archive (monthly climate) and NOAA ONI (El Nino / La Nina).
Results are cached as CSV in data/cache. On Render's free tier the disk is ephemeral,
so the cache simply rebuilds after a restart (or move it to Neon later)."""
from __future__ import annotations

import io
import re
import time
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "data" / "cache"
CACHE.mkdir(parents=True, exist_ok=True)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
ONI_URL = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"
SEASONS = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"]
SEASON_TO_MONTH = {s: i + 1 for i, s in enumerate(SEASONS)}  # centre month of each 3-month season

REGION_NUM = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5}


def region_number(region: str) -> int:
    m = re.match(r"[IV]+", str(region).strip().upper())
    return REGION_NUM.get(m.group(0), 3) if m else 3


def load_districts() -> pd.DataFrame:
    return pd.read_csv(ROOT / "data" / "districts.csv")


def _fresh(path: Path, max_age_days: float) -> bool:
    return path.exists() and (time.time() - path.stat().st_mtime) < max_age_days * 86400


def fetch_monthly_climate(name: str, lat: float, lon: float, start: str = "1991-01-01",
                          max_age_days: float = 30) -> pd.DataFrame:
    """Monthly rain (mm), mean temp (C) and ET0 (mm) for one district. Columns: date, rain_mm, temp_c, et0_mm."""
    path = CACHE / f"clim_{re.sub(r'[^a-z0-9]+', '_', name.lower())}.csv"
    if _fresh(path, max_age_days):
        return pd.read_csv(path, parse_dates=["date"])

    import httpx  # imported here so training/tests work without network libs

    end = pd.Timestamp.today().normalize() - pd.Timedelta(days=7)  # archive lags real time by a few days
    params = {
        "latitude": lat, "longitude": lon,
        "start_date": start, "end_date": end.strftime("%Y-%m-%d"),
        "daily": "precipitation_sum,temperature_2m_mean,et0_fao_evapotranspiration",
        "timezone": "Africa/Harare",
    }
    r = httpx.get(ARCHIVE_URL, params=params, timeout=90)
    r.raise_for_status()
    daily = pd.DataFrame(r.json()["daily"])
    daily["time"] = pd.to_datetime(daily["time"])
    m = daily.set_index("time").resample("MS").agg(
        {"precipitation_sum": "sum", "temperature_2m_mean": "mean", "et0_fao_evapotranspiration": "sum"}
    )
    m.columns = ["rain_mm", "temp_c", "et0_mm"]
    m = m.reset_index().rename(columns={"time": "date"})
    m = m[m["date"] + pd.offsets.MonthEnd(0) <= end]  # drop the incomplete current month
    m = m.dropna()
    m.to_csv(path, index=False)
    return m


def fetch_oni(max_age_days: float = 15) -> pd.DataFrame:
    """Oceanic Nino Index. Columns: date (centre month), oni. >= +0.5 El Nino, <= -0.5 La Nina."""
    path = CACHE / "oni.csv"
    if _fresh(path, max_age_days):
        return pd.read_csv(path, parse_dates=["date"])

    import httpx

    r = httpx.get(ONI_URL, timeout=60)
    r.raise_for_status()
    df = pd.read_csv(io.StringIO(r.text), sep=r"\s+")
    df["month"] = df["SEAS"].map(SEASON_TO_MONTH)
    df["date"] = pd.to_datetime(dict(year=df["YR"], month=df["month"], day=1))
    out = df[["date", "ANOM"]].rename(columns={"ANOM": "oni"}).sort_values("date")
    out.to_csv(path, index=False)
    return out
