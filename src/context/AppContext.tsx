import {
  createContext, useCallback, useContext, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import {
  initialIncidents, initialMonitors, initialNotifications,
  type AppNotification, type DateRange, type Incident, type Monitor,
} from '../data/mock';

export interface Toast { id: number; title: string; detail?: string }

interface AppState {
  monitors: Monitor[];
  incidents: Incident[];
  notifications: AppNotification[];
  dateRange: DateRange;
  setDateRange: (r: DateRange) => void;
  search: string;
  setSearch: (s: string) => void;
  addMonitorOpen: boolean;
  setAddMonitorOpen: (open: boolean) => void;
  addMonitor: (m: Omit<Monitor, 'id' | 'spark' | 'checksToday' | 'lastChecked' | 'uptime30d'>) => void;
  updateMonitor: (id: string, patch: Partial<Monitor>) => void;
  deleteMonitor: (id: string) => void;
  checkNow: (id: string) => void;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  toasts: Toast[];
  toast: (title: string, detail?: string) => void;
  userName: string;
  setUserName: (n: string) => void;
  loggedIn: boolean;
  setLoggedIn: (v: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [monitors, setMonitors] = useState<Monitor[]>(initialMonitors);
  const [incidents, setIncidents] = useState<Incident[]>(initialIncidents);
  const [notifications, setNotifications] = useState<AppNotification[]>(initialNotifications);
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [search, setSearch] = useState('');
  const [addMonitorOpen, setAddMonitorOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [userName, setUserName] = useState('Muzammil');
  const [loggedIn, setLoggedIn] = useState(true);
  const toastId = useRef(0);

  const toast = useCallback((title: string, detail?: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, title, detail }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const addMonitor: AppState['addMonitor'] = useCallback((m) => {
    setMonitors((prev) => [
      {
        ...m,
        id: `mon-${Date.now()}`,
        uptime30d: 100,
        lastChecked: 'Just now',
        checksToday: 1,
        spark: Array.from({ length: 16 }, () => m.responseTime || 180),
      },
      ...prev,
    ]);
  }, []);

  const updateMonitor = useCallback((id: string, patch: Partial<Monitor>) => {
    setMonitors((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const deleteMonitor = useCallback((id: string) => {
    setMonitors((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const checkNow = useCallback((id: string) => {
    setMonitors((prev) =>
      prev.map((m) => {
        if (m.id !== id || m.status === 'paused') return m;
        const base = m.responseTime || 240;
        const next = Math.max(42, Math.round(base * (0.82 + Math.random() * 0.36)));
        return {
          ...m,
          responseTime: m.status === 'offline' ? 0 : next,
          lastChecked: 'Just now',
          checksToday: m.checksToday + 1,
          spark: [...m.spark.slice(1), m.status === 'offline' ? base : next],
        };
      }),
    );
  }, []);

  const updateIncident = useCallback((id: string, patch: Partial<Incident>) => {
    setIncidents((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const value = useMemo<AppState>(() => ({
    monitors, incidents, notifications, dateRange, setDateRange,
    search, setSearch, addMonitorOpen, setAddMonitorOpen,
    addMonitor, updateMonitor, deleteMonitor, checkNow,
    updateIncident, markAllRead, markRead, toasts, toast,
    userName, setUserName, loggedIn, setLoggedIn,
  }), [monitors, incidents, notifications, dateRange, search, addMonitorOpen,
    addMonitor, updateMonitor, deleteMonitor, checkNow, updateIncident,
    markAllRead, markRead, toasts, toast, userName, loggedIn]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
