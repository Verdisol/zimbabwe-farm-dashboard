"""SPI, drought classes, ENSO phase and the feature table used by the drought model."""
from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import stats

LEADS = (1, 2, 3)  # months ahead that the drought model predicts
CLASS_NAMES = {0: "normal_or_wet", 1: "moderate", 2: "severe_or_extreme"}

FEATURES = [
    "spi1", "spi3", "spi6", "spi12",
    "rain_lag1", "rain_lag2", "rain_lag3",
    "temp_anom", "water_bal3",
    "oni", "oni_lag3", "oni_trend3",
    "m_sin", "m_cos", "lat", "lon",
]


def spi(rain: pd.Series, scale: int, ref_start="1991-01-01", ref_end="2020-12-31") -> pd.Series:
    """Standardized Precipitation Index (McKee et al., 1993): gamma fit per calendar month on a
    fixed reference period, zero-rain months handled with a mixed distribution."""
    agg = rain.rolling(scale, min_periods=scale).sum()
    out = pd.Series(np.nan, index=rain.index)
    for month in range(1, 13):
        sel = agg[agg.index.month == month].dropna()
        ref = sel[(sel.index >= ref_start) & (sel.index <= ref_end)]
        pos = ref[ref > 0]
        if len(ref) < 15 or len(pos) < 10:
            continue
        p_zero = 1 - len(pos) / len(ref)
        a, _, b = stats.gamma.fit(pos, floc=0)
        cdf = p_zero + (1 - p_zero) * stats.gamma.cdf(sel, a, loc=0, scale=b)
        out.loc[sel.index] = stats.norm.ppf(np.clip(cdf, 1e-6, 1 - 1e-6))
    return out


def drought_class(s: pd.Series) -> pd.Series:
    """0 normal/wet (SPI > -1), 1 moderate (-1.5 < SPI <= -1), 2 severe/extreme (SPI <= -1.5)."""
    c = np.where(s <= -1.5, 2.0, np.where(s <= -1.0, 1.0, 0.0))
    c[s.isna().to_numpy()] = np.nan
    return pd.Series(c, index=s.index)


def enso_phase(oni_value: float) -> str:
    if oni_value >= 0.5:
        return "el_nino"
    if oni_value <= -0.5:
        return "la_nina"
    return "neutral"


def spell_lengths(cls: pd.Series, threshold: int = 1) -> list[int]:
    """Lengths (months) of consecutive runs with drought class >= threshold."""
    runs, n = [], 0
    for v in (cls >= threshold).to_numpy():
        if v:
            n += 1
        elif n:
            runs.append(n)
            n = 0
    if n:
        runs.append(n)
    return runs


def build_features(clim: pd.DataFrame, oni: pd.DataFrame, lat: float, lon: float) -> pd.DataFrame:
    """One row per month. Index = month start. Contains FEATURES, cls_now and targets y1..y3."""
    df = clim.sort_values("date").set_index("date")[["rain_mm", "temp_c", "et0_mm"]].copy()
    df = df.join(oni.set_index("date")["oni"], how="left")
    df["oni"] = df["oni"].ffill(limit=3)  # latest published ONI carried forward a few months

    r = df["rain_mm"]
    for k in (1, 3, 6, 12):
        df[f"spi{k}"] = spi(r, k)
    for lag in (1, 2, 3):
        df[f"rain_lag{lag}"] = r.shift(lag)
    df["temp_anom"] = df["temp_c"] - df["temp_c"].groupby(df.index.month).transform("mean")
    df["water_bal3"] = r.rolling(3).sum() - df["et0_mm"].rolling(3).sum()
    df["oni_lag3"] = df["oni"].shift(3)
    df["oni_trend3"] = df["oni"] - df["oni"].shift(3)
    df["m_sin"] = np.sin(2 * np.pi * df.index.month / 12)
    df["m_cos"] = np.cos(2 * np.pi * df.index.month / 12)
    df["lat"], df["lon"] = lat, lon

    df["cls_now"] = drought_class(df["spi3"])
    for lead in LEADS:
        df[f"y{lead}"] = df["cls_now"].shift(-lead)
    return df
