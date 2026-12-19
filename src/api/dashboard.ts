import { api } from './client';
import { toIncident, toMonitor } from './adapters';
import type { DateRange, SeriesPoint } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface DashboardOverview {
  totalMonitors: number; onlineMonitors: number; offlineMonitors: number;
  degradedMonitors: number; pausedMonitors: number; activeIncidents: number;
  overallUptime: number | null; downtimePercent: number | null;
  avgResponseTime: number | null; totalChecks: number; range: string;
  recentActivity: any[];
}
export interface Performance {
  range: string; uptime: number | null; downtime: number | null;
  avgResponseTime: number | null; p95ResponseTime: number | null;
  totalChecks: number; mttrSeconds: number | null;
}

export const dashboardApi = {
  overview: (range: DateRange) => api<DashboardOverview>(`/dashboard/overview?range=${range}`),
  charts: async (range: DateRange): Promise<SeriesPoint[]> =>
    (await api<{ series: SeriesPoint[] }>(`/dashboard/charts?range=${range}`)).series,
  monitors: async () => (await api<any[]>('/dashboard/monitors')).map(toMonitor),
  recentIncidents: async (limit = 5) =>
    (await api<any[]>(`/dashboard/recent-incidents?limit=${limit}`)).map(toIncident),
  performance: (range: DateRange) => api<Performance>(`/dashboard/performance?range=${range}`),
};
