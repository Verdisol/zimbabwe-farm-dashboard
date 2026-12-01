"""Advice keys (for the Next.js language files) with English fallback text.
The frontend should translate by key; text_en only guarantees the API is usable on day one.
Have extension officers (AGRITEX) review all wording before it goes live."""

EN = {
    "enso.el_nino": "El Nino conditions are present. Zimbabwe often has a below-normal rainy season in El Nino years, but not every El Nino year is dry.",
    "enso.la_nina": "La Nina conditions are present. Rainfall is often normal to above normal, which can bring waterlogging or floods, and dry spells can still occur.",
    "enso.neutral": "ENSO is neutral, so it gives little guidance about this season. Follow the local forecast.",
    "drought.none": "Drought risk is low for the next 3 months. Plan normally and keep following forecasts.",
    "drought.watch": "Some drought risk is forecast. Prefer early-maturing varieties, stagger planting dates and keep seed for replanting.",
    "drought.moderate": "Moderate drought is likely. Use drought-tolerant crops such as sorghum, millets and cowpeas, mulch and use planting basins to hold water, and put water and inputs on the best fields first.",
    "drought.severe": "Severe drought is likely. Reduce planted area to what you can support, protect water for the critical flowering stage, plan feed and water for livestock, and contact your AGRITEX officer.",
    "advice.disclaimer": "Indicative guidance only. Confirm with AGRITEX and the Meteorological Services Department.",
}


def drought_advice(forecast: list[dict], enso: str) -> list[dict]:
    peak = max((f["p_drought"] for f in forecast), default=0)
    severe = max((f["p_severe"] for f in forecast), default=0)
    if severe >= 0.4:
        level = "drought.severe"
    elif peak >= 0.5:
        level = "drought.moderate"
    elif peak >= 0.3:
        level = "drought.watch"
    else:
        level = "drought.none"
    keys = [f"enso.{enso}", level, "advice.disclaimer"]
    return [{"key": k, "text_en": EN[k]} for k in keys]
