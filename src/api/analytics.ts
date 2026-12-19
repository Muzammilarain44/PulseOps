import { api } from './client';
import type { DateRange } from '../types';
import type { DashboardOverview } from './dashboard';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const analyticsApi = {
  overview: (range: DateRange) => api<DashboardOverview>(`/analytics/overview?range=${range}`),
  uptime: (range: DateRange) => api<{ series: any[] }>(`/analytics/uptime?range=${range}`),
  responseTime: (range: DateRange) => api<{ series: any[] }>(`/analytics/response-time?range=${range}`),
  downtime: (range: DateRange) => api<{ series: any[] }>(`/analytics/downtime?range=${range}`),
  history: () => api<any[]>('/analytics/history'),
  byMonitor: (range: DateRange) => api<any[]>(`/analytics/by-monitor?range=${range}`),
};
