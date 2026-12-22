# PulseOps — Website & API Monitoring

PulseOps is a full-stack SaaS platform for monitoring website availability,
uptime, downtime, response time, SSL certificates, incidents and
performance analytics — with a premium black & white monochrome dashboard.

![PulseOps dashboard](docs/screenshots/dashboard-desktop.png)

- **Frontend** (repository root): React 19 + TypeScript + Vite + Tailwind +
  Lucide + Recharts + React Router. Desktop-first, responsive to mobile.
- **Backend** (`backend/`): Python 3.12 + FastAPI + PostgreSQL +
  SQLAlchemy 2 + Alembic, with a real monitoring engine (SSRF-protected),
  JWT auth, incidents, SSL expiry checks, notifications and public status
  pages. See [`backend/README.md`](backend/README.md).

The frontend is connected to the backend API — monitors, checks, incidents,
analytics and notifications all come from real database records. There is
no mock data in the app.

## Run the complete project locally

**1. Backend + PostgreSQL (Docker):**

```bash
cd backend
docker compose up --build
# API: http://localhost:8000 · Docs: http://localhost:8000/docs
```

Or without Docker (SQLite quick start):

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # set DATABASE_URL=sqlite:///./pulseops.db and a real SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload
```

**2. Frontend:**

```bash
cp .env.example .env.local   # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev                  # http://localhost:5173
```

Then open the app, register an account, add a monitor, and watch real
checks, uptime and incidents appear.

## Environment variables

Frontend (`.env.local`, never commit real secrets):

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL without `/api/v1`, e.g. `http://localhost:8000` |

Backend variables (`DATABASE_URL`, `SECRET_KEY`, `FRONTEND_ORIGIN`,
monitoring limits, optional `SMTP_*`) are documented in
[`backend/.env.example`](backend/.env.example) and
[`backend/README.md`](backend/README.md). Set `FRONTEND_ORIGIN` to the
frontend's exact origin for CORS.

## Authentication flow

Register/login returns a short-lived JWT access token (kept in memory) and
a rotating refresh token. The client refreshes automatically on 401
(single-flight), restores the session after page reload, and logout revokes
the refresh token on the backend. The backend issues JSON tokens (no
HttpOnly-cookie flow yet), so the refresh token is stored in
`localStorage` — a documented trade-off; see `src/api/client.ts`.

## Project structure

```
src/
  api/          API service layer (client, auth, monitors, dashboard,
                analytics, incidents, notifications, statusPages, settings)
  components/   Layout, AuthScreen, MonitorTable, AddMonitorModal, ui
  context/      AppContext — API-driven auth/monitors/incidents/notifications
  pages/        Dashboard, Monitors, Incidents, Analytics, StatusPage,
                Settings, Help
  types/        Shared frontend types
backend/
  app/          FastAPI app (core, models, schemas, api, monitoring,
                services, workers)
  alembic/      Database migrations
  tests/        24 pytest tests
  docs/         FRONTEND_INTEGRATION.md — screen-to-endpoint mapping
```

## Design system

Strict black & white monochrome: `#000000` background, `#050505` sidebar,
`#111111`/`#151515` cards, `#292929` borders, white headings/numbers,
`#B3B3B3`/`#888888` secondary text. Colour appears only inside charts and
subtle status indicators. Typography is Inter.

## Tests

```bash
npm run build                        # frontend type-check + production build
cd backend && python -m pytest -q    # 24 backend tests
```

## Current limitations

- Not yet deployed; run locally or deploy frontend + backend + PostgreSQL
  with the env vars above.
- Email sending needs SMTP configuration; in-app notifications always work.
- Status-page email subscriptions, weekly reports, billing/plan changes,
  avatar upload, workspace/timezone preferences and two-factor auth are
  not yet implemented on the backend and are labelled unavailable in the UI.
- Ping/ICMP monitors are not supported (HTTPS/HTTP/API/keyword/port are).
- The scheduler must run in one backend process; free-tier hosts that
  sleep will pause checks while asleep.
