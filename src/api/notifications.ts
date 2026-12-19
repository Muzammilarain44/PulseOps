import { api } from './client';
import { toNotification } from './adapters';
import type { AppNotification } from '../types';

export interface NotificationPrefs {
  emailNotifications: boolean; incidentAlerts: boolean; recoveryAlerts: boolean;
  sslExpiryAlerts: boolean; slowResponseAlerts: boolean; weeklyReport: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const notificationsApi = {
  list: async (): Promise<AppNotification[]> =>
    (await api<any[]>('/notifications')).map(toNotification),
  markRead: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => api<void>('/notifications/read-all', { method: 'POST' }),
  getPrefs: () => api<NotificationPrefs>('/settings/notifications'),
  updatePrefs: (patch: Record<string, boolean>) =>
    api<NotificationPrefs>('/settings/notifications', { method: 'PUT', body: patch }),
};
