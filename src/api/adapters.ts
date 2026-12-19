import type { AppNotification, Incident, Monitor } from '../types';

/** Map backend JSON to the shapes the existing components already render. */

export function formatInterval(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  if (seconds < 3600) return `${seconds / 60} min`;
  return `${seconds / 3600} hr`;
}

export function relativeTime(iso: string | null): string {
  if (!iso) return 'Not checked yet';
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.max(0, Math.floor(diff / 1000));
  if (sec < 10) return 'Just now';
  if (sec < 60) return `${sec} sec ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const min = Math.floor(seconds / 60);
  if (min < 60) return `${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h ${min % 60} min`;
  return `${Math.floor(hr / 24)} days`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function toMonitor(raw: any): Monitor {
  return {
    id: raw.id, name: raw.name, url: raw.url, type: raw.type,
    status: raw.status, responseTime: raw.responseTime,
    uptime30d: raw.uptime30d,
    lastChecked: raw.status === 'paused' ? 'Paused' : relativeTime(raw.lastChecked),
    interval: formatInterval(raw.intervalSeconds),
    intervalSeconds: raw.intervalSeconds, region: raw.region,
    sslDaysLeft: raw.sslDaysLeft, checksToday: raw.checksToday,
    spark: raw.spark ?? [], timeout: raw.timeout,
    expectedStatusCode: raw.expectedStatusCode, keyword: raw.keyword,
    isActive: raw.isActive,
  };
}

export function toIncident(raw: any): Incident {
  const status = raw.status === 'resolved'
    ? 'resolved'
    : raw.acknowledgedAt ? 'acknowledged' : 'active';
  return {
    id: raw.id, title: raw.title, monitor: raw.monitorName,
    monitorId: raw.monitorId, startedAt: formatDateTime(raw.startedAt),
    resolvedAt: raw.resolvedAt ? formatDateTime(raw.resolvedAt) : null,
    duration: formatDuration(raw.durationSeconds), status,
    backendStatus: raw.status, severity: raw.severity,
    cause: raw.description ?? '',
    timeline: (raw.timeline ?? []).map((e: any) => ({
      time: formatDateTime(e.createdAt), title: e.title, detail: e.detail ?? '',
    })),
  };
}

const KIND: Record<string, AppNotification['kind']> = {
  downtime: 'down', incident: 'down', recovery: 'up',
  ssl_expiry: 'ssl', slow_response: 'slow',
};

export function toNotification(raw: any): AppNotification {
  return {
    id: raw.id, title: raw.title, detail: raw.message,
    time: relativeTime(raw.createdAt),
    kind: KIND[raw.notificationType] ?? 'down', read: raw.isRead,
  };
}
