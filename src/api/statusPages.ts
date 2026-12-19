import { api } from './client';
import { toIncident } from './adapters';
import type { Incident } from '../types';

export interface StatusPage {
  id: string; title: string; slug: string; description: string | null;
  isPublic: boolean; monitorIds: string[]; createdAt: string;
}
export interface PublicStatus {
  title: string; slug: string; description: string | null;
  overallStatus: string;
  services: { name: string; url: string; status: string; uptime30d: number | null; history90d: number[] }[];
  activeIncidents: Incident[]; recentIncidents: Incident[]; updatedAt: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const statusPagesApi = {
  list: () => api<StatusPage[]>('/status-pages'),
  create: (input: { title: string; slug?: string; description?: string; is_public: boolean; monitor_ids: string[] }) =>
    api<StatusPage>('/status-pages', { method: 'POST', body: input }),
  update: (id: string, input: { title?: string; description?: string; is_public?: boolean; monitor_ids?: string[] }) =>
    api<StatusPage>(`/status-pages/${id}`, { method: 'PUT', body: input }),
  remove: (id: string) => api<void>(`/status-pages/${id}`, { method: 'DELETE' }),
  public: async (slug: string): Promise<PublicStatus> => {
    const raw = await api<any>(`/status/${slug}`, { auth: false });
    return {
      ...raw,
      activeIncidents: (raw.activeIncidents ?? []).map(toIncident),
      recentIncidents: (raw.recentIncidents ?? []).map(toIncident),
    };
  },
};
