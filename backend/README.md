# Climate-Smart Advisory API (FastAPI)

## Run locally (needs Python 3.10 or newer)
    pip install -r requirements.txt
    python train.py drought                    # downloads 1991-now climate per district + NOAA ONI, trains, evaluates
    python train.py yields --csv data/yields.csv   # needs REAL yields: district,crop,year,yield_t_ha
    uvicorn app.main:app --reload

data/districts.csv holds the 64 districts from the dashboard's locationData.ts.
Any saved location also works: /api/drought/Some%20Ward?lat=-19.0&lng=29.5

## Deploy on Render
Build: `pip install -r requirements.txt`  |  Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
Env var: `ALLOWED_ORIGINS=https://<your-app>.vercel.app`
Commit the trained files in models/ (they are small) so Render does not need to train.

## Endpoints
GET /api/districts | /api/enso | /api/drought/{district} | /api/yield/{district}/{crop}

## Rules built in (from the proposal)
- Models are judged on held-out years/seasons against a baseline; `validated` is true only if they beat it.
- Yield is never shown unless validated on real observed yields. Synthetic data can never validate a model.
- Every response carries retrieved_at; advice comes as keys + English fallback text for the language files.
