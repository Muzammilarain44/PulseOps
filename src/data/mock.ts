/**
 * PulseOps mock data.
 * Everything in this file is realistic DEMO data for the frontend phase.
 * It is not live monitoring data. When the backend is built, these shapes
 * become the API contract and this file is replaced by API calls.
 */

export type MonitorStatus = 'online' | 'offline' | 'degraded' | 'paused';
export type MonitorType = 'HTTPS' | 'HTTP' | 'API' | 'Ping' | 'Port' | 'Keyword';
export type IncidentStatus = 'active' | 'acknowledged' | 'resolved';
export type DateRange = '24h' | '7d' | '30d' | '90d';

export interface Monitor {
  id: string;
  name: string;
  url: string;
  type: MonitorType;
  status: MonitorStatus;
  responseTime: number; // ms
  uptime30d: number; // %
  lastChecked: string;
  interval: string;
  region: string;
  sslDaysLeft: number | null;
  checksToday: number;
  spark: number[];
}

export interface IncidentEvent {
  time: string;
  title: string;
  detail: string;
}

export interface Incident {
  id: string;
  title: string;
  monitor: string;
  monitorId: string;
  startedAt: string;
  resolvedAt: string | null;
  duration: string;
  status: IncidentStatus;
  severity: 'critical' | 'major' | 'minor';
  cause: string;
  timeline: IncidentEvent[];
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  kind: 'down' | 'up' | 'ssl' | 'slow';
  read: boolean;
}

export const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];

/** Deterministic pseudo-random generator so demo charts are stable. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function spark(seed: number, base: number, spread: number, n = 16): number[] {
  const rnd = seeded(seed);
  return Array.from({ length: n }, (_, i) =>
    Math.round(base + Math.sin(i / 2.4) * spread * 0.5 + (rnd() - 0.5) * spread),
  );
}

export const initialMonitors: Monitor[] = [
  {
    id: 'mon-1', name: 'Main Website', url: 'https://pulseops.io', type: 'HTTPS',
    status: 'online', responseTime: 184, uptime30d: 99.98, lastChecked: '32 sec ago',
    interval: '1 min', region: 'Frankfurt', sslDaysLeft: 64, checksToday: 1284,
    spark: spark(11, 185, 46),
  },
  {
    id: 'mon-2', name: 'API Server', url: 'https://api.pulseops.io/health', type: 'API',
    status: 'online', responseTime: 96, uptime30d: 99.95, lastChecked: '18 sec ago',
    interval: '30 sec', region: 'Frankfurt', sslDaysLeft: 64, checksToday: 2568,
    spark: spark(23, 98, 30),
  },
  {
    id: 'mon-3', name: 'Database', url: 'db.pulseops.io:5432', type: 'Port',
    status: 'degraded', responseTime: 612, uptime30d: 99.71, lastChecked: '44 sec ago',
    interval: '1 min', region: 'Frankfurt', sslDaysLeft: null, checksToday: 1281,
    spark: spark(37, 540, 260),
  },
  {
    id: 'mon-4', name: 'Admin Panel', url: 'https://admin.pulseops.io', type: 'HTTPS',
    status: 'online', responseTime: 243, uptime30d: 100, lastChecked: '51 sec ago',
    interval: '5 min', region: 'Virginia', sslDaysLeft: 21, checksToday: 257,
    spark: spark(41, 240, 58),
  },
  {
    id: 'mon-5', name: 'Blog Website', url: 'https://blog.pulseops.io', type: 'HTTPS',
    status: 'offline', responseTime: 0, uptime30d: 98.86, lastChecked: '1 min ago',
    interval: '1 min', region: 'Singapore', sslDaysLeft: 9, checksToday: 1279,
    spark: spark(53, 310, 90),
  },
  {
    id: 'mon-6', name: 'Checkout API', url: 'https://api.pulseops.io/checkout', type: 'API',
    status: 'online', responseTime: 158, uptime30d: 99.92, lastChecked: '26 sec ago',
    interval: '30 sec', region: 'Virginia', sslDaysLeft: 64, checksToday: 2561,
    spark: spark(67, 160, 44),
  },
  {
    id: 'mon-7', name: 'Docs Site', url: 'https://docs.pulseops.io', type: 'HTTPS',
    status: 'online', responseTime: 201, uptime30d: 99.99, lastChecked: '2 min ago',
    interval: '5 min', region: 'Frankfurt', sslDaysLeft: 112, checksToday: 255,
    spark: spark(71, 205, 40),
  },
  {
    id: 'mon-8', name: 'Status Page', url: 'https://status.pulseops.io', type: 'HTTPS',
    status: 'paused', responseTime: 0, uptime30d: 99.9, lastChecked: 'Paused yesterday',
    interval: '1 min', region: 'Singapore', sslDaysLeft: 48, checksToday: 0,
    spark: spark(83, 175, 36),
  },
];

export const initialIncidents: Incident[] = [
  {
    id: 'inc-1042', title: 'Blog Website is down (HTTP 502)', monitor: 'Blog Website',
    monitorId: 'mon-5', startedAt: 'Today, 09:41 AM', resolvedAt: null, duration: '36 min',
    status: 'active', severity: 'critical',
    cause: 'Origin server returned 502 Bad Gateway on 3 consecutive checks from Singapore and Frankfurt.',
    timeline: [
      { time: '09:41 AM', title: 'Downtime detected', detail: 'Check failed with HTTP 502 from Singapore region.' },
      { time: '09:42 AM', title: 'Confirmed from second region', detail: 'Frankfurt check also returned 502. Incident opened.' },
      { time: '09:42 AM', title: 'Alert sent', detail: 'Email and in-app notification sent to Muzammil.' },
      { time: '09:55 AM', title: 'Still down', detail: '14 consecutive failed checks. No recovery yet.' },
    ],
  },
  {
    id: 'inc-1041', title: 'Database response time above 600 ms', monitor: 'Database',
    monitorId: 'mon-3', startedAt: 'Today, 08:17 AM', resolvedAt: null, duration: '2 h 00 min',
    status: 'acknowledged', severity: 'major',
    cause: 'Average TCP connect time rose from 210 ms to 612 ms. Threshold is 500 ms.',
    timeline: [
      { time: '08:17 AM', title: 'Slow response detected', detail: 'Response time crossed the 500 ms threshold.' },
      { time: '08:24 AM', title: 'Acknowledged', detail: 'Muzammil acknowledged the incident.' },
      { time: '09:30 AM', title: 'Still degraded', detail: 'Response time remains between 540–680 ms.' },
    ],
  },
  {
    id: 'inc-1038', title: 'API Server timeout (30 s)', monitor: 'API Server',
    monitorId: 'mon-2', startedAt: 'Yesterday, 11:03 PM', resolvedAt: 'Yesterday, 11:19 PM',
    duration: '16 min', status: 'resolved', severity: 'critical',
    cause: 'Health endpoint stopped responding during a deployment. Recovered automatically.',
    timeline: [
      { time: '11:03 PM', title: 'Downtime detected', detail: 'Health endpoint timed out after 30 seconds.' },
      { time: '11:04 PM', title: 'Alert sent', detail: 'Email notification sent.' },
      { time: '11:19 PM', title: 'Recovered', detail: 'Endpoint responded in 88 ms. Incident resolved.' },
    ],
  },
  {
    id: 'inc-1035', title: 'SSL certificate expires in 9 days', monitor: 'Blog Website',
    monitorId: 'mon-5', startedAt: 'Dec 17, 06:00 AM', resolvedAt: null, duration: '2 days',
    status: 'acknowledged', severity: 'minor',
    cause: 'The TLS certificate for blog.pulseops.io expires in 9 days and auto-renewal has not run yet.',
    timeline: [
      { time: 'Dec 17, 06:00 AM', title: 'Expiry warning', detail: 'Certificate has 9 days remaining.' },
      { time: 'Dec 17, 09:12 AM', title: 'Acknowledged', detail: 'Renewal planned before expiry.' },
    ],
  },
  {
    id: 'inc-1031', title: 'Main Website intermittent 503 errors', monitor: 'Main Website',
    monitorId: 'mon-1', startedAt: 'Dec 15, 03:48 PM', resolvedAt: 'Dec 15, 04:05 PM',
    duration: '17 min', status: 'resolved', severity: 'major',
    cause: 'Load balancer returned 503 for roughly 40% of checks during a traffic spike.',
    timeline: [
      { time: '03:48 PM', title: 'Errors detected', detail: '503 responses from Virginia region.' },
      { time: '03:52 PM', title: 'Alert sent', detail: 'Email and in-app notification sent.' },
      { time: '04:05 PM', title: 'Recovered', detail: 'All regions responding normally again.' },
    ],
  },
  {
    id: 'inc-1027', title: 'Admin Panel DNS resolution failure', monitor: 'Admin Panel',
    monitorId: 'mon-4', startedAt: 'Dec 12, 01:22 AM', resolvedAt: 'Dec 12, 01:31 AM',
    duration: '9 min', status: 'resolved', severity: 'major',
    cause: 'DNS lookup failed from two regions, then recovered without intervention.',
    timeline: [
      { time: '01:22 AM', title: 'DNS failure detected', detail: 'Hostname could not be resolved.' },
      { time: '01:31 AM', title: 'Recovered', detail: 'DNS resolving normally from all regions.' },
    ],
  },
];

export const initialNotifications: AppNotification[] = [
  { id: 'n1', title: 'Blog Website is down', detail: 'HTTP 502 from Singapore · 36 min ago', time: '36m', kind: 'down', read: false },
  { id: 'n2', title: 'Database is slow', detail: 'Response time 612 ms (threshold 500 ms)', time: '2h', kind: 'slow', read: false },
  { id: 'n3', title: 'SSL expiring soon', detail: 'blog.pulseops.io certificate expires in 9 days', time: '2d', kind: 'ssl', read: false },
  { id: 'n4', title: 'API Server recovered', detail: 'Back online after 16 minutes of downtime', time: '11h', kind: 'up', read: true },
];

export interface SeriesPoint {
  label: string;
  uptime: number;
  mainSite: number;
  api: number;
  response: number;
  p95: number;
  availability: number;
  downtimeMin: number;
  checks: number;
}

const RANGE_POINTS: Record<DateRange, { count: number; label: (i: number, total: number) => string }> = {
  '24h': { count: 24, label: (i) => `${String(i).padStart(2, '0')}:00` },
  '7d': { count: 28, label: (i) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][Math.floor(i / 4)] + (i % 4 === 0 ? '' : '') },
  '30d': { count: 30, label: (i) => `Dec ${i + 1}` },
  '90d': { count: 45, label: (i) => `Day ${i * 2 + 1}` },
};

export function getSeries(range: DateRange): SeriesPoint[] {
  const { count, label } = RANGE_POINTS[range];
  const rnd = seeded(range === '24h' ? 101 : range === '7d' ? 202 : range === '30d' ? 303 : 404);
  return Array.from({ length: count }, (_, i) => {
    const dip = i === Math.floor(count * 0.72) ? 1.9 : i === Math.floor(count * 0.35) ? 0.7 : 0;
    const uptime = Math.min(100, Math.max(96.4, 99.94 - dip - rnd() * 0.22));
    const response = Math.round(176 + Math.sin(i / 3.1) * 38 + rnd() * 52 + dip * 130);
    return {
      label: label(i, count),
      uptime: Number(uptime.toFixed(2)),
      mainSite: Number(Math.min(100, uptime + 0.03).toFixed(2)),
      api: Number(Math.max(96.8, uptime - 0.06 - rnd() * 0.1).toFixed(2)),
      response,
      p95: Math.round(response * 1.85 + rnd() * 60),
      availability: Number(Math.min(100, uptime + 0.02).toFixed(2)),
      downtimeMin: dip > 0 ? Math.round(dip * 9) : rnd() > 0.82 ? Math.round(rnd() * 4) : 0,
      checks: Math.round(820 + rnd() * 260),
    };
  });
}

export const performanceSummary = {
  uptime: 99.94,
  downtime: 0.06,
  avgResponse: 212,
  totalChecks: 128_540,
  mttr: '14 min',
  sslMonitored: 7,
};

/** 90 days of status bars for the public status page. 0=up, 1=degraded, 2=down */
export function statusBars(seed: number): number[] {
  const rnd = seeded(seed);
  return Array.from({ length: 90 }, () => {
    const r = rnd();
    return r > 0.985 ? 2 : r > 0.94 ? 1 : 0;
  });
}
