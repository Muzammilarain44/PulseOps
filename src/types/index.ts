export type MonitorStatus = 'online' | 'offline' | 'degraded' | 'paused' | 'pending';
export type MonitorType = 'HTTPS' | 'HTTP' | 'API' | 'Port' | 'Keyword';
export type IncidentStatus = 'active' | 'acknowledged' | 'resolved';
export type DateRange = '24h' | '7d' | '30d' | '90d';

export interface User {
  id: string; fullName: string; email: string; isActive: boolean;
  plan: string; createdAt: string;
}

export interface Monitor {
  id: string; name: string; url: string; type: MonitorType;
  status: MonitorStatus; responseTime: number | null;
  uptime30d: number | null; lastChecked: string;
  interval: string; intervalSeconds: number; region: string;
  sslDaysLeft: number | null; checksToday: number; spark: number[];
  timeout: number; expectedStatusCode: number; keyword: string | null;
  isActive: boolean;
}

export interface IncidentEvent { time: string; title: string; detail: string }

export interface Incident {
  id: string; title: string; monitor: string; monitorId: string;
  startedAt: string; resolvedAt: string | null; duration: string;
  status: IncidentStatus; backendStatus: string;
  severity: 'critical' | 'major' | 'minor'; cause: string;
  timeline: IncidentEvent[];
}

export interface AppNotification {
  id: string; title: string; detail: string; time: string;
  kind: 'down' | 'up' | 'ssl' | 'slow'; read: boolean;
}

export interface SeriesPoint {
  label: string; uptime: number | null; response: number | null;
  p95: number | null; availability: number | null;
  downtimeMin: number; checks: number;
}

export const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];
