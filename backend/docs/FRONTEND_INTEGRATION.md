# PulseOps Frontend Integration

**Status: COMPLETED (Phase 3, 2026-12-19).** The frontend is connected to
this API: auth (register/login/refresh/logout/session restore), dashboard,
monitors CRUD + pause/resume/check/edit/delete, incidents, analytics,
notifications + preferences, settings (profile/password), and status-page
management + public view all use real database data. Mock data was removed
(`src/data/mock.ts` deleted). Verified with a production frontend build,
24/24 backend tests, and a live browser E2E against a running backend +
database (register → session restore → add monitor → dashboard/analytics/
incidents → create status page → settings profile update).

Remaining limitations are listed at the bottom. The original plan is kept
below for reference.

Phase 1 inspection result: the approved frontend lives at the repository
root (`src/`, `index.html`, `package.json`, ...) — there is no `frontend/`
folder, and nothing was moved. The backend was added beside it in
`backend/`. **No frontend file was modified.** This document maps every
screen to the API that now backs it, and lists the exact small frontend
changes needed to replace mock data with live data while preserving the
design 100%.

## What the frontend expects today

From `src/data/mock.ts` and the pages:

- `Monitor`: `id, name, url, type, status (online|offline|degraded|paused),
  responseTime, uptime30d, lastChecked, interval, region, sslDaysLeft,
  checksToday, spark[]`
- `Incident`: `id, title, monitor, startedAt, resolvedAt, duration, status
  (active|acknowledged|resolved), severity, cause, timeline[]`
- `AppNotification`: `id, title, detail, time, kind, read`
- Chart `SeriesPoint`: `label, uptime, mainSite, api, response, p95,
  availability, downtimeMin, checks`
- Screens: Dashboard (4 metric cards, 4 charts, monitor table, recent
  incidents, performance strip), Monitors, Incidents, Analytics, Status
  Page, Settings, Help. Global state in `src/context/AppContext.tsx`;
  search + date range (24h/7d/30d/90d) in the top bar.

## Endpoint mapping

| Frontend need | Backend endpoint | Notes |
|---|---|---|
| Login / register / session | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `GET /auth/me` | Store access token in memory, refresh token securely; refresh on 401 once, then retry |
| Sidebar user + plan | `GET /api/v1/auth/me` | Returns `fullName`, `email`, `plan` |
| Dashboard metric cards | `GET /api/v1/dashboard/overview?range=` | `totalMonitors, onlineMonitors, activeIncidents, overallUptime` (null = no data yet, show "—") |
| 4 dashboard charts | `GET /api/v1/dashboard/charts?range=` | One `series[]` with `label, uptime, availability, response, p95, downtimeMin, checks` |
| Monitor status table | `GET /api/v1/dashboard/monitors` or `GET /api/v1/monitors` | Same shape as frontend `Monitor`, plus `intervalSeconds` (format to "1 min" in UI), `timeout`, `expectedStatusCode` |
| Recent incidents | `GET /api/v1/dashboard/recent-incidents` | Map `status`: investigating/identified/monitoring → "active" (or "acknowledged" if `acknowledgedAt` set), resolved → "resolved"; `description` = frontend `cause`; format `durationSeconds` |
| Performance strip | `GET /api/v1/dashboard/performance?range=` | `uptime, downtime, avgResponseTime, totalChecks, mttrSeconds` |
| Monitors page + filters | `GET /api/v1/monitors` | Filter/sort client-side as today, or refetch |
| Add Monitor modal | `POST /api/v1/monitors` | Send `name, url, monitor_type (lowercase), monitoring_interval` in seconds (30/60/300/600/1800), `region`; 422 `detail` is user-ready text for the modal error box |
| Monitor actions | `POST /monitors/{id}/check|pause|resume`, `DELETE /monitors/{id}`, `PUT /monitors/{id}` | Each returns the updated monitor (except delete: 204) |
| Monitor detail modal | `GET /monitors/{id}`, `GET /monitors/{id}/history`, `GET /monitors/{id}/stats?range=` | `sslDaysLeft` already on the monitor object |
| Incidents page | `GET /api/v1/incidents?status=active|resolved`, `GET /incidents/{id}`, `POST /incidents/{id}/acknowledge`, `PATCH /incidents/{id}` | Timeline events: `title, detail, createdAt` |
| Analytics page | `GET /api/v1/analytics/overview|uptime|response-time|downtime|by-monitor?range=` | CSV export can stay client-side from the series |
| Status Page preview | `GET /api/v1/status/{slug}` (public), manage via `/api/v1/status-pages` | `services[]` includes `history90d` bars (0/1/2) exactly as the UI renders |
| Notifications dropdown | `GET /api/v1/notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all` | Map `notificationType`: downtime→down, recovery→up, ssl_expiry→ssl, slow_response→slow; `message` = frontend `detail`; format `createdAt` as relative time |
| Settings: profile | `PATCH /api/v1/auth/me`, `POST /api/v1/auth/change-password` | |
| Settings: notifications | `GET|PUT /api/v1/settings/notifications` | Toggle names match: `incidentAlerts, recoveryAlerts, sslExpiryAlerts, slowResponseAlerts, weeklyReport, emailNotifications` |
| Top-bar search | Client-side over `GET /monitors` result (as today) | No backend change needed |
| Date range selector | Pass `range=24h|7d|30d|90d` to dashboard/analytics calls | Same values the UI already uses |

## Frontend changes that were made (design untouched)

Only data-layer files change; no component markup, styling, layout or
navigation changes:

1. **New file `src/api/client.ts`** — fetch wrapper with
   `VITE_API_URL` base, bearer token, one refresh-and-retry on 401, and
   error normalisation (`detail` string → toast).
2. **`src/context/AppContext.tsx`** — replace `initialMonitors /
   initialIncidents / initialNotifications` imports with API loads on
   mount; mutations (`addMonitor`, `updateMonitor`, `deleteMonitor`,
   `checkNow`, `updateIncident`, `markRead`) call the endpoints above and
   update state from responses. Toasts, search, date range stay as-is.
3. **Login screen** — the app currently starts logged in as a demo user.
   Add a minimal sign-in form reusing the existing logged-out card design
   in `Layout.tsx`; store tokens, call `GET /auth/me` for the sidebar.
4. **Small formatting adapters** (in the API layer, not components):
   `intervalSeconds` → "1 min", incident status/duration mapping,
   notification kind/relative-time mapping, `null` uptime → "—".
5. **Remove the "Demo data" badge** in the top bar once live, and point
   `VITE_API_URL` at the deployed backend. Add the frontend origin to the
   backend's `FRONTEND_ORIGIN`.

Known intentional differences:

- Frontend Add Monitor offers a **Ping** type; the backend supports
  https/http/api/keyword/port. Either hide Ping in the modal or map it to
  a port check on 443. (ICMP ping from cloud hosts is unreliable/blocked,
  so it is not faked.)
- Chart `mainSite`/`api` per-monitor lines: the backend series is
  account-wide. Per-monitor series can be added later via
  `GET /monitors/{id}/history` if those two lines must stay separate.
- `downtimeMin` in chart buckets currently counts failed checks in the
  bucket (each check represents one interval of downtime).
