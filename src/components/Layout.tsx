import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, BarChart3, Bell, CalendarDays, CheckCheck, ChevronDown,
  CircleHelp, Gauge, Globe, LayoutDashboard, LogOut, Menu, MonitorSmartphone,
  Plus, Search, Settings, ShieldCheck, X, Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DATE_RANGES } from '../data/mock';
import { Dropdown, Select, StatusBadge, Toasts } from './ui';
import AddMonitorModal from './AddMonitorModal';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/monitors', label: 'Monitors', icon: MonitorSmartphone, end: false },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/status', label: 'Status Page', icon: Globe, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
  { to: '/help', label: 'Help & Support', icon: CircleHelp, end: false },
];

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="PulseOps home">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-black">
        <Activity size={19} strokeWidth={2.6} />
      </span>
      {!compact && (
        <span className="text-[19px] font-extrabold tracking-tight text-white">
          Pulse<span className="text-secondary">Ops</span>
        </span>
      )}
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { monitors, incidents, userName, setLoggedIn, setAddMonitorOpen } = useApp();
  const activeIncidents = incidents.filter((i) => i.status !== 'resolved').length;

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-2 pt-6">
        <Logo />
        <p className="mt-2.5 pl-[46px] text-xs font-semibold text-muted">Website & API monitoring</p>
      </div>

      <div className="px-4 pt-5">
        <button
          onClick={() => { setAddMonitorOpen(true); onNavigate?.(); }}
          className="btn-primary w-full !py-2.5"
        >
          <Plus size={17} strokeWidth={2.6} /> Add monitor
        </button>
      </div>

      <nav className="mt-6 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main navigation">
        <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Menu</p>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? 'bg-white text-black'
                  : 'text-secondary hover:bg-card2 hover:text-white'
              }`
            }
          >
            <item.icon size={18} strokeWidth={2.2} />
            <span className="flex-1">{item.label}</span>
            {item.label === 'Monitors' && (
              <span className="rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-bold text-white">
                {monitors.length}
              </span>
            )}
            {item.label === 'Incidents' && activeIncidents > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">
                {activeIncidents}
              </span>
            )}
          </NavLink>
        ))}

        <div className="px-1 pt-6">
          <div className="rounded-2xl border border-line bg-card p-4">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-white" />
              <p className="text-sm font-bold text-white">Pro plan</p>
            </div>
            <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-secondary">
              {monitors.length} of 50 monitors used. 30-second checks included.
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#262626]">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (monitors.length / 50) * 100)}%` }} />
            </div>
            <Link to="/settings" onClick={onNavigate}
              className="mt-3.5 block rounded-xl border border-line py-2 text-center text-[13px] font-bold text-white transition hover:bg-card2">
              Manage plan
            </Link>
          </div>
        </div>
      </nav>

      <div className="border-t border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-extrabold text-black">
            {userName.trim().charAt(0).toUpperCase() || 'M'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{userName}</p>
            <p className="text-xs font-medium text-muted">Pro account</p>
          </div>
          <button
            onClick={() => setLoggedIn(false)}
            className="icon-btn !h-9 !w-9" aria-label="Log out" title="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

const NOTIF_ICON = {
  down: <AlertTriangle size={16} className="text-red-400" />,
  up: <CheckCheck size={16} className="text-emerald-400" />,
  ssl: <ShieldCheck size={16} className="text-amber-400" />,
  slow: <Gauge size={16} className="text-amber-400" />,
};

function Topbar({ onMenu }: { onMenu: () => void }) {
  const {
    search, setSearch, monitors, notifications, markAllRead, markRead,
    dateRange, setDateRange, userName, setLoggedIn,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchFocused, setSearchFocused] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return monitors
      .filter((m) => m.name.toLowerCase().includes(q) || m.url.toLowerCase().includes(q))
      .slice(0, 6);
  }, [search, monitors]);

  useEffect(() => { setSearchFocused(false); }, [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-black/85 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button className="icon-btn lg:hidden" onClick={onMenu} aria-label="Open navigation">
          <Menu size={19} />
        </button>

        <div className="relative w-full max-w-[440px]">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
            onKeyDown={(e) => { if (e.key === 'Enter') navigate('/monitors'); }}
            placeholder="Search monitors…"
            aria-label="Search monitors"
            className="w-full rounded-xl border border-line bg-card py-2.5 pl-10 pr-4 text-sm font-medium text-white placeholder:text-muted outline-none transition focus:border-white/60 focus:ring-2 focus:ring-white/10"
          />
          {searchFocused && search.trim() && (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 animate-fadeUp rounded-2xl border border-line bg-[#101010] p-2 shadow-pop">
              {results.length === 0 ? (
                <p className="px-3 py-3 text-sm font-medium text-secondary">
                  No monitors match “{search}”.
                </p>
              ) : results.map((m) => (
                <button
                  key={m.id}
                  className="menu-item !py-2.5"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => navigate('/monitors')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-white">{m.name}</span>
                    <span className="block truncate text-xs text-muted">{m.url}</span>
                  </span>
                  <StatusBadge status={m.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          <span className="hidden rounded-full border border-line bg-card px-3 py-1.5 text-xs font-bold text-secondary xl:inline-flex">
            Demo data · backend not connected
          </span>
          <div className="hidden items-center gap-2 md:flex">
            <CalendarDays size={16} className="text-muted" />
            <Select
              ariaLabel="Date range"
              value={dateRange}
              options={DATE_RANGES}
              onChange={setDateRange}
            />
          </div>

          <Dropdown width="w-[min(380px,calc(100vw-32px))]" trigger={
            <button className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
              <Bell size={18} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-black">
                  {unread}
                </span>
              )}
            </button>
          }>
            {(close) => (
              <div>
                <div className="flex items-center justify-between px-3 pb-2 pt-2">
                  <p className="text-sm font-extrabold text-white">Notifications</p>
                  <button
                    onClick={markAllRead}
                    className="text-xs font-bold text-secondary transition hover:text-white"
                  >
                    Mark all read
                  </button>
                </div>
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => { markRead(n.id); close(); navigate(n.kind === 'ssl' ? '/monitors' : '/incidents'); }}
                    className="menu-item !items-start !py-3"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card">
                      {NOTIF_ICON[n.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read ? 'font-semibold text-secondary' : 'font-bold text-white'}`}>
                        {n.title}
                      </span>
                      <span className="mt-0.5 block text-[13px] font-medium text-muted">{n.detail}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-muted">{n.time}</span>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-white" />}
                  </button>
                ))}
              </div>
            )}
          </Dropdown>

          <Dropdown width="w-60" trigger={
            <button className="flex items-center gap-2.5 rounded-xl border border-line bg-card py-1.5 pl-1.5 pr-3 transition hover:bg-card2" aria-label="Profile menu">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[13px] font-extrabold text-black">
                {userName.trim().charAt(0).toUpperCase() || 'M'}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-[110px] truncate text-[13px] font-bold leading-tight text-white">{userName}</span>
                <span className="block text-[11px] font-medium leading-tight text-muted">Pro plan</span>
              </span>
              <ChevronDown size={15} className="text-secondary" />
            </button>
          }>
            {(close) => (
              <>
                <div className="px-3 pb-2 pt-2">
                  <p className="text-sm font-extrabold text-white">{userName}</p>
                  <p className="text-xs font-medium text-muted">muzammil@pulseops.io</p>
                </div>
                <div className="my-1 border-t border-line" />
                <button className="menu-item" onClick={() => { close(); navigate('/settings'); }}>
                  <Settings size={16} /> Profile & settings
                </button>
                <button className="menu-item" onClick={() => { close(); navigate('/status'); }}>
                  <Globe size={16} /> Public status page
                </button>
                <button className="menu-item" onClick={() => { close(); navigate('/help'); }}>
                  <CircleHelp size={16} /> Help & support
                </button>
                <div className="my-1 border-t border-line" />
                <button className="menu-item" onClick={() => { close(); setLoggedIn(false); }}>
                  <LogOut size={16} /> Log out
                </button>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </header>
  );
}

function LoggedOut() {
  const { setLoggedIn, userName } = useApp();
  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-5">
      <div className="w-full max-w-[420px] animate-fadeUp rounded-3xl border border-line bg-card p-8 text-center shadow-card">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="mt-7 text-2xl font-extrabold text-white">You are logged out</h1>
        <p className="mt-2 text-sm font-medium leading-relaxed text-secondary">
          Your monitors keep running in the background. Sign back in to see
          uptime, incidents and analytics.
        </p>
        <button className="btn-primary mt-7 w-full !py-3" onClick={() => setLoggedIn(true)}>
          Sign back in as {userName}
        </button>
        <p className="mt-4 text-xs font-medium text-muted">
          Demo frontend — real authentication arrives with the backend.
        </p>
      </div>
    </div>
  );
}

export default function Layout({ children }: { children?: ReactNode }) {
  const { loggedIn } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setMobileOpen(false); window.scrollTo({ top: 0 }); }, [location.pathname]);

  if (!loggedIn) return <LoggedOut />;

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-line bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile / tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[284px] animate-fadeUp border-r border-line bg-sidebar">
            <button
              className="icon-btn absolute right-4 top-5 z-10 !h-9 !w-9"
              onClick={() => setMobileOpen(false)} aria-label="Close navigation"
            >
              <X size={17} />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
          {children ?? (<Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><p className="text-sm font-bold text-secondary">Loading…</p></div>}><Outlet /></Suspense>)}
          <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 pb-2">
            <p className="text-xs font-medium text-muted">
              PulseOps v1.0.0 · Frontend demo with realistic mock data — no live checks are running yet.
            </p>
            <div className="flex gap-5 text-xs font-semibold text-secondary">
              <Link to="/status" className="transition hover:text-white">Status page</Link>
              <Link to="/help" className="transition hover:text-white">Support</Link>
              <Link to="/settings" className="transition hover:text-white">Settings</Link>
            </div>
          </footer>
        </main>
      </div>

      <AddMonitorModal />
      <Toasts />
    </div>
  );
}
