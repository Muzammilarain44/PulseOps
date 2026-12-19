import { api } from './client';
import { toIncident } from './adapters';
import type { Incident } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const incidentsApi = {
  list: async (): Promise<Incident[]> => (await api<any[]>('/incidents')).map(toIncident),
  get: async (id: string) => toIncident(await api(`/incidents/${id}`)),
  update: async (id: string, patch: { status?: string; description?: string }) =>
    toIncident(await api(`/incidents/${id}`, { method: 'PATCH', body: patch })),
  acknowledge: async (id: string) =>
    toIncident(await api(`/incidents/${id}/acknowledge`, { method: 'POST' })),
};
