# PulseOps — Website & API Monitoring (Frontend)

PulseOps is a premium, desktop-first SaaS frontend for monitoring website
availability, uptime, downtime, response time, SSL certificates, incidents
and performance analytics.

**Phase 1 is frontend only.** There is no backend yet and no live checks are
running: every number on screen is realistic mock data, clearly labelled
"Demo data" in the interface. The mock shapes in `src/data/mock.ts` are the
intended API contract for the backend phase.

## Design system

Strict black & white monochrome theme. Colour appears only inside charts
(and subtle green/amber/red status indicators).

| Token | Value | Used for |
|---|---|---|
| Main background | `#000000` | App background |
| Sidebar background | `#050505` | Fixed left sidebar |
| Card background | `#111111` | Dashboard cards |
| Secondary card | `#151515` | Nested cards, hover states |
| Borders | `#292929` | All borders and dividers |
| Primary text | `#FFFFFF` | Headings, numbers, important text |
| Secondary text | `#B3B3B3` | Supporting text |
| Muted text | `#888888` | Captions, table headers |

Buttons are white with black text (primary) or black/transparent with white
text and a grey border (secondary). No purple, no blue branding, no
gradients in the UI chrome, no neon glow. Typography is Inter.

## Tech stack

- React 19 + TypeScript
- Vite 6
- Tailwind CSS 3 (design tokens in `tailwind.config.js`)
- Lucide React icons
- Recharts (all analytics graphs)
- React Router 7 (hash routing, so the built app also works from static
  hosting and local files without server rewrites)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build:

```bash
npm run build      # type-checks, then builds into dist/
npm run preview    # preview the production build
```

## Pages

| Route | Page | Highlights |
|---|---|---|
| `#/` | Dashboard | Welcome header, 4 metric cards with sparklines, Uptime Overview, Response Time, Website Availability and Historical Performance charts, monitor status table, recent incidents, performance summary |
| `#/monitors` | Monitors | Status tabs, search, type filter, sorting, Add Monitor modal, per-monitor actions (details, check now, pause/resume, delete), detail modal with response chart and SSL status |
| `#/incidents` | Incidents | Active / acknowledged / resolved filters, severity, expandable detail with cause and event timeline, acknowledge and resolve actions |
| `#/analytics` | Analytics | Date-range driven uptime, response-time and downtime charts, per-monitor performance table, CSV export |
| `#/status` | Status Page | Public status page preview: overall status banner, per-service 90-day uptime bars, recent incidents, email subscribe, copy public link |
| `#/settings` | Settings | Profile, account/plan, notification preferences with toggles, password change with validation, two-factor toggle |
| `#/help` | Help & Support | FAQ accordion and a validated support form |

## Working interactions (all client-side for now)

- Sidebar navigation with active states, monitor/incident counts, mobile drawer
- Global monitor search in the top bar with live results dropdown
- Date range selector (24h / 7d / 30d / 90d) that re-drives every chart
- Notifications dropdown with unread badge and mark-as-read
- Profile dropdown, log out / sign back in screen
- Add Monitor modal with URL validation; new monitors appear everywhere
- Monitor table actions, incident acknowledge/resolve, settings toggles,
  CSV export, status-page subscribe — all with toast confirmations

## Project structure

```
src/
  App.tsx                  Routes (pages are lazy-loaded)
  main.tsx                 Entry point
  index.css                Design tokens, base styles, component classes
  context/AppContext.tsx   Shared app state (monitors, incidents, toasts…)
  data/mock.ts             Types + realistic demo data + chart series
  components/
    Layout.tsx             Sidebar, top bar, search, notifications, profile
    ui.tsx                 Badges, stat cards, chart cards, dropdowns, toasts
    MonitorTable.tsx       Monitor table + detail modal
    AddMonitorModal.tsx    Add-monitor form with validation
  pages/
    Dashboard.tsx  Monitors.tsx  Incidents.tsx  Analytics.tsx
    StatusPage.tsx Settings.tsx  Help.tsx
```

## Responsiveness

Desktop-first, optimised for 1440px and 1920px (content caps at 1600px).
The sidebar becomes a drawer on tablets/phones, grids collapse, and tables
scroll horizontally inside their cards, so the layout also works on mobile.

## Next phase (backend — not built yet)

1. API for monitors, checks, incidents, auth and notifications
2. Scheduler that performs real HTTP/TCP checks from regions
3. SSL expiry scanning and alert delivery (email first)
4. Replace `src/data/mock.ts` calls with API calls — the types already match
5. Persist settings, plans and the public status page per workspace
