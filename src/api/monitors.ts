import { api } from './client';
import { toMonitor } from './adapters';
import type { Monitor } from '../types';

export interface MonitorInput {
  name: string; url: string; monitor_type: string;
  monitoring_interval: number; timeout?: number;
  expected_status_code?: number; keyword?: string | null; region?: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const one = (raw: any) => toMonitor(raw);

export const monitorsApi = {
  list: async (): Promise<Monitor[]> => (await api<any[]>('/monitors')).map(one),
  create: async (input: MonitorInput) => one(await api('/monitors', { method: 'POST', body: input })),
  update: async (id: string, input: Partial<MonitorInput>) =>
    one(await api(`/monitors/${id}`, { method: 'PUT', body: input })),
  remove: (id: string) => api<void>(`/monitors/${id}`, { method: 'DELETE' }),
  pause: async (id: string) => one(await api(`/monitors/${id}/pause`, { method: 'POST' })),
  resume: async (id: string) => one(await api(`/monitors/${id}/resume`, { method: 'POST' })),
  check: async (id: string) => one(await api(`/monitors/${id}/check`, { method: 'POST' })),
  history: (id: string) => api<any[]>(`/monitors/${id}/history`),
  stats: (id: string, range: string) => api<any>(`/monitors/${id}/stats?range=${range}`),
};
