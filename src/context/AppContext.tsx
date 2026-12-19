import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { ApiError, getRefreshToken, refreshAccessToken, setOnAuthLost } from '../api/client';
import { authApi } from '../api/auth';
import { monitorsApi, type MonitorInput } from '../api/monitors';
import { incidentsApi } from '../api/incidents';
import { notificationsApi } from '../api/notifications';
import type {
  AppNotification, DateRange, Incident, Monitor, User,
} from '../types';

export interface Toast { id: number; title: string; detail?: string }

interface AppState {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  loadError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  monitors: Monitor[];
  incidents: Incident[];
  notifications: AppNotification[];
  refreshData: () => Promise<void>;
  dateRange: DateRange;
  setDateRange: (r: DateRange) => void;
  search: string;
  setSearch: (s: string) => void;
  addMonitorOpen: boolean;
  setAddMonitorOpen: (open: boolean) => void;
  editingMonitor: Monitor | null;
  setEditingMonitor: (m: Monitor | null) => void;
  createMonitor: (input: MonitorInput) => Promise<Monitor>;
  updateMonitor: (id: string, input: Partial<MonitorInput>) => Promise<Monitor>;
  deleteMonitor: (id: string) => Promise<void>;
  pauseMonitor: (id: string) => Promise<void>;
  resumeMonitor: (id: string) => Promise<void>;
  checkMonitor: (id: string) => Promise<void>;
  acknowledgeIncident: (id: string) => Promise<void>;
  resolveIncident: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  toasts: Toast[];
  toast: (title: string, detail?: string) => void;
  userName: string;
}

const Ctx = createContext<AppState | null>(null);

export function errorMessage(err: unknown): string {
  return err instanceof ApiError || err instanceof Error
    ? err.message
    : 'Something went wrong. Please try again.';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [search, setSearch] = useState('');
  const [addMonitorOpen, setAddMonitorOpen] = useState(false);
  const [editingMonitor, setEditingMonitor] = useState<Monitor | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((title: string, detail?: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, title, detail }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const refreshData = useCallback(async () => {
    const [m, i, n] = await Promise.all([
      monitorsApi.list(), incidentsApi.list(), notificationsApi.list(),
    ]);
    setMonitors(m);
    setIncidents(i);
    setNotifications(n);
    setLoadError(null);
  }, []);

  const loadAll = useCallback(async () => {
    setDataLoading(true);
    try {
      await refreshData();
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setDataLoading(false);
    }
  }, [refreshData]);

  // Restore the session after a page refresh.
  useEffect(() => {
    setOnAuthLost(() => setUser(null));
    (async () => {
      try {
        if (getRefreshToken() && await refreshAccessToken()) {
          setUser(await authApi.me());
        }
      } catch {
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    })();
    return () => setOnAuthLost(null);
  }, []);

  useEffect(() => {
    if (user) void loadAll();
  }, [user, loadAll]);

  // Keep statuses fresh while the app is open.
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => { void refreshData().catch(() => {}); }, 30_000);
    return () => window.clearInterval(timer);
  }, [user, refreshData]);

  const login = useCallback(async (email: string, password: string) => {
    await authApi.login(email, password);
    setUser(await authApi.me());
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    await authApi.register(name, email, password);
    await authApi.login(email, password);
    setUser(await authApi.me());
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setMonitors([]);
    setIncidents([]);
    setNotifications([]);
  }, []);

  const replaceMonitor = useCallback((updated: Monitor) => {
    setMonitors((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      return exists ? prev.map((m) => (m.id === updated.id ? updated : m)) : [updated, ...prev];
    });
  }, []);

  const createMonitor = useCallback(async (input: MonitorInput) => {
    const created = await monitorsApi.create(input);
    replaceMonitor(created);
    void refreshData().catch(() => {});
    return created;
  }, [replaceMonitor, refreshData]);

  const updateMonitor = useCallback(async (id: string, input: Partial<MonitorInput>) => {
    const updated = await monitorsApi.update(id, input);
    replaceMonitor(updated);
    return updated;
  }, [replaceMonitor]);

  const deleteMonitor = useCallback(async (id: string) => {
    await monitorsApi.remove(id);
    setMonitors((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const pauseMonitor = useCallback(async (id: string) => {
    replaceMonitor(await monitorsApi.pause(id));
  }, [replaceMonitor]);

  const resumeMonitor = useCallback(async (id: string) => {
    replaceMonitor(await monitorsApi.resume(id));
    void refreshData().catch(() => {});
  }, [replaceMonitor, refreshData]);

  const checkMonitor = useCallback(async (id: string) => {
    replaceMonitor(await monitorsApi.check(id));
    void refreshData().catch(() => {});
  }, [replaceMonitor, refreshData]);

  const replaceIncident = useCallback((updated: Incident) => {
    setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }, []);

  const acknowledgeIncident = useCallback(async (id: string) => {
    replaceIncident(await incidentsApi.acknowledge(id));
  }, [replaceIncident]);

  const resolveIncident = useCallback(async (id: string) => {
    replaceIncident(await incidentsApi.update(id, { status: 'resolved' }));
  }, [replaceIncident]);

  const markRead = useCallback(async (id: string) => {
    await notificationsApi.markRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationsApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const value = useMemo<AppState>(() => ({
    user, authLoading, dataLoading, loadError,
    login, register, logout, setUser,
    monitors, incidents, notifications, refreshData,
    dateRange, setDateRange, search, setSearch,
    addMonitorOpen, setAddMonitorOpen, editingMonitor, setEditingMonitor,
    createMonitor, updateMonitor, deleteMonitor, pauseMonitor, resumeMonitor,
    checkMonitor, acknowledgeIncident, resolveIncident,
    markAllRead, markRead, toasts, toast,
    userName: user?.fullName ?? '',
  }), [user, authLoading, dataLoading, loadError, login, register, logout,
    monitors, incidents, notifications, refreshData, dateRange, search,
    addMonitorOpen, editingMonitor, createMonitor, updateMonitor, deleteMonitor,
    pauseMonitor, resumeMonitor, checkMonitor, acknowledgeIncident,
    resolveIncident, markAllRead, markRead, toasts, toast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
