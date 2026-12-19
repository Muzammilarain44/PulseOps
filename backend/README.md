# PulseOps Backend

FastAPI + PostgreSQL backend for PulseOps, the website & API monitoring
SaaS. It provides real monitoring checks, uptime/downtime calculations from
stored results, incident management, SSL expiry monitoring, notifications,
analytics and public status pages.

The existing frontend (repository root) is untouched. This backend lives in
`backend/` and its JSON responses use the same camelCase field names as the
frontend types in `src/data/mock.ts`. See
[`docs/FRONTEND_INTEGRATION.md`](docs/FRONTEND_INTEGRATION.md) for the exact
endpoint-to-screen mapping and the small frontend changes needed to switch
from mock data to this API.

## Technology stack

- Python 3.12, FastAPI, Uvicorn, Pydantic v2
- PostgreSQL + SQLAlchemy 2.0 + Alembic + psycopg 3
  (SQLite also works for local development and tests)
- JWT access tokens + rotating, revocable refresh tokens (hashed in DB)
- Argon2 password hashing (pwdlib)
- APScheduler background worker (no Redis/Celery needed at this scale)
- httpx monitoring engine with SSRF protection
- Pytest + HTTPX/MockTransport tests (no real websites in tests)

## Folder structure

```
backend/
  app/
    main.py                  FastAPI app, CORS, health, routers
    core/
      config.py              Settings from environment
      database.py            Engine/session (PostgreSQL or SQLite)
      security.py            Argon2 hashing, JWT, refresh tokens
    models/models.py         11 tables: users, refresh_tokens, monitors,
                             monitoring_results, incidents, incident_events,
                             ssl_records, notifications,
                             notification_settings, status_pages,
                             status_page_monitors
    schemas/schemas.py       Pydantic schemas (camelCase JSON)
    api/
      deps.py                Current-user dependency, auth rate limiting
      serializers.py         ORM -> frontend-shaped dicts
      v1/auth.py             Register/login/refresh/logout/profile
      v1/monitors.py         Monitor CRUD, pause/resume/check/history/stats
      v1/dashboard.py        Dashboard + analytics endpoints
      v1/incidents.py        Incident history/detail/acknowledge
      v1/notifications.py    Notifications + settings
      v1/status_pages.py     Status page management + public view
    monitoring/
      url_safety.py          SSRF protection, DNS validation, IP pinning
      checker.py             HTTP(S)/keyword/port check engine
      ssl_check.py           TLS certificate inspection
    services/
      monitoring_service.py  Persist results, incident lifecycle, SSL warnings
      analytics.py           Uptime/downtime/response calculations
      notifications.py       In-app + optional SMTP email notifications
    workers/scheduler.py     APScheduler due-monitor checker
  alembic/                   Migrations (initial schema included)
  tests/                     24 pytest tests
  Dockerfile                 Production image (migrates on start)
  docker-compose.yml         Local PostgreSQL + API
  .env.example               Every environment variable, no real secrets
```

## Quick start (Docker, recommended)

```bash
cd backend
docker compose up --build
# API:  http://localhost:8000
# Docs: http://localhost:8000/docs
```

## Manual setup

Requires Python 3.12+ and (for production) PostgreSQL 14+.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env               # then edit .env (see below)

alembic upgrade head               # create the database schema
uvicorn app.main:app --reload      # http://localhost:8000/docs
```

### PostgreSQL

Create a database and user, then point `DATABASE_URL` at it:

```sql
CREATE USER pulseops WITH PASSWORD 'a-strong-password';
CREATE DATABASE pulseops OWNER pulseops;
```

```
DATABASE_URL=postgresql+psycopg://pulseops:a-strong-password@localhost:5432/pulseops
```

For a quick local try without PostgreSQL, use SQLite instead:
`DATABASE_URL=sqlite:///./pulseops.db` (the scheduler and all features work;
PostgreSQL is the production choice).

### Environment variables

See `.env.example` for the full list. The important ones:

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL (or SQLite) connection string |
| `SECRET_KEY` | Long random JWT secret — generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access token lifetime (default 30) |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh token lifetime (default 14) |
| `FRONTEND_ORIGIN` | Comma-separated CORS origins, e.g. your Vercel URL |
| `MONITORING_DEFAULT_INTERVAL` | Default check interval, seconds |
| `MONITORING_TIMEOUT` | Default check timeout, seconds |
| `MONITORING_ENABLED` | Set `false` to disable the scheduler (e.g. extra API replicas) |
| `MAX_MONITORS_PER_USER` | Per-account monitor cap (default 50) |
| `FAILURE_THRESHOLD` | Consecutive failures before an incident opens (default 2) |
| `RECOVERY_THRESHOLD` | Consecutive successes before auto-resolve (default 1) |
| `SMTP_*` | Optional email notifications; blank = in-app only |

Never commit a real `.env`. It is git-ignored.

## How monitoring works

1. Each monitor has an interval (30s, 1m, 5m, 10m or 30m) and a
   `next_check_at`. The scheduler ticks every 15 seconds and checks due
   monitors. Creating or resuming a monitor also runs an immediate check.
2. Before any request, the URL is SSRF-validated: http/https only, no
   embedded credentials, hostname resolved via DNS, and **every** resolved
   address must be a public IP. Loopback, private, link-local (including
   the cloud metadata address 169.254.169.254), multicast and reserved
   ranges are rejected.
3. The connection is pinned to a validated IP (Host header + TLS SNI keep
   the real hostname), so DNS cannot change between validation and
   connection. Redirects are followed manually (max 5) and every hop is
   re-validated. Response bodies are capped at 1 MB.
4. Every check is stored in `monitoring_results`. Uptime % =
   successful / total × 100, computed from those rows; a period with no
   checks returns `null`, never a fake 100%.
5. After `FAILURE_THRESHOLD` consecutive failures an incident opens (no
   duplicates for one outage) and the owner is notified. After
   `RECOVERY_THRESHOLD` successes it auto-resolves with a full timeline.
6. HTTPS monitors get an SSL record (issuer, validity window) refreshed at
   most every 12 hours, with one warning notification at each of the
   30/14/7-day thresholds.

Monitor types: `https`, `http`, `api` (HTTP check with expected status),
`keyword` (body must contain the keyword), `port` (TCP connect, e.g.
`db.example.com:5432`).

## API overview

Base path `/api/v1`. Interactive docs at `/docs`, ReDoc at `/redoc`.

- **Auth:** `POST /auth/register|login|refresh|logout`, `GET|PATCH /auth/me`,
  `POST /auth/change-password`
- **Monitors:** `GET|POST /monitors`, `GET|PUT|DELETE /monitors/{id}`,
  `POST /monitors/{id}/pause|resume|check`,
  `GET /monitors/{id}/history|stats?range=24h|7d|30d|90d`
- **Dashboard:** `GET /dashboard/overview|charts|monitors|recent-incidents|performance`
- **Analytics:** `GET /analytics/overview|uptime|response-time|downtime|history|by-monitor`
- **Incidents:** `GET /incidents`, `GET|PATCH /incidents/{id}`,
  `POST /incidents/{id}/acknowledge`
- **Notifications:** `GET /notifications`, `PATCH /notifications/{id}/read`,
  `POST /notifications/read-all`, `GET|PUT /settings/notifications`
- **Status pages:** `GET|POST /status-pages`, `PUT|DELETE /status-pages/{id}`,
  public `GET /status/{slug}` (no auth)
- **Health:** `GET /health` (includes database status and version)

All user data is isolated: every query is scoped to the authenticated user,
and other users' resources return 404.

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

24 tests cover registration/login/refresh rotation/logout, protected
routes, monitor CRUD, SSRF rejection (including DNS-rebinding and
redirect-to-private), mocked check success/failure/keyword/timeout,
incident open/recover lifecycle, uptime math (including the empty period),
dashboard/analytics shapes, user isolation and public status pages.
Tests use a throwaway SQLite database and mocked HTTP — no real websites.

## Deployment notes

- The `Dockerfile` runs `alembic upgrade head` then Uvicorn on `$PORT`.
- Set `ENVIRONMENT=production`, a real `SECRET_KEY`, the production
  `DATABASE_URL`, and `FRONTEND_ORIGIN` to your frontend's exact origin.
- Run the scheduler in **one** process only. If you scale API replicas, set
  `MONITORING_ENABLED=false` on all but one.
- Free-tier hosts that sleep will pause checks while asleep; that is a
  hosting limit, not an app error. Do not use artificial keep-alive
  traffic to bypass free-tier inactivity limits.

## Troubleshooting

- **`422 That address resolves to a private or restricted network`** — the
  URL's DNS points at a non-public IP (localhost, LAN, metadata). This is
  SSRF protection working as intended; monitor a public URL instead.
- **401 on every request** — access token expired (30 min default); call
  `POST /auth/refresh` with the refresh token, or log in again.
- **CORS errors in the browser** — add your frontend's exact origin to
  `FRONTEND_ORIGIN` (scheme + host, no trailing slash) and restart.
- **Checks not running** — confirm `MONITORING_ENABLED=true`, the monitor
  is not paused, and only one process is expected to run the scheduler.
- **Migration errors** — check `DATABASE_URL` is reachable and the user can
  create tables; run `alembic current` to see the applied revision.
