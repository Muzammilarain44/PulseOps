import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, CheckCircle2, Gauge, Globe, Plus,
  ShieldCheck, Timer,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { errorMessage, useApp } from '../context/AppContext';
import { dashboardApi, type DashboardOverview, type Performance } from '../api/dashboard';
import type { SeriesPoint } from '../types';
import MonitorTable from '../components/MonitorTable';
import { ChartCard, ChartTooltip, LegendDot, StatCard, StatusBadge } from '../components/ui';

export default function Dashboard() {
  const { monitors, incidents, dateRange, search, setAddMonitorOpen, userName, dataLoading } = useApp();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [performance, setPerformance] = useState<Performance | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setError('');
    Promise.all([
      dashboardApi.overview(dateRange),
      dashboardApi.charts(dateRange),
      dashboardApi.performance(dateRange),
    ]).then(([o, c, perf]) => {
      if (cancelled) return;
      setOverview(o); setSeries(c); setPerformance(perf);
    }).catch((err) => { if (!cancelled) setError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [dateRange, monitors.length]);

  const online = overview?.onlineMonitors ?? monitors.filter((m) => m.status === 'online').length;
  const totalMonitors = overview?.totalMonitors ?? monitors.length;
  const activeIncidents = incidents.filter((i) => i.status !== 'resolved');
  const overallUptime = overview?.overallUptime ?? null;

  const visibleMonitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? monitors.filter((m) => m.name.toLowerCase().includes(q) || m.url.toLowerCase().includes(q))
      : monitors;
    return list.slice(0, 5);
  }, [monitors, search]);

  const rangeLabel = { '24h': 'last 24 hours', '7d': 'last 7 days', '30d': 'last 30 days', '90d': 'last 90 days' }[dateRange];

  return (
    <div>
      {/* Welcome */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-extrabold leading-tight tracking-tight text-white sm:text-[34px]">
            Welcome back, {userName}!
          </h1>
          <p className="mt-1.5 text-[15px] font-medium text-secondary">
            Here's what's happening with your monitoring platform today.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button className="btn-ghost" onClick={() => navigate('/status')}>
            <Globe size={16} /> View status page
          </button>
          <button className="btn-primary" onClick={() => setAddMonitorOpen(true)}>
            <Plus size={17} strokeWidth={2.6} /> Add monitor
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm font-semibold text-red-200">
          {error}
        </div>
      )}
      {dataLoading && monitors.length === 0 && (
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading dashboard">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card h-[168px] animate-pulse p-5">
              <div className="h-10 w-10 rounded-xl bg-card2" />
              <div className="mt-5 h-4 w-28 rounded bg-card2" />
              <div className="mt-3 h-9 w-20 rounded bg-card2" />
            </div>
          ))}
        </div>
      )}
      {!dataLoading && totalMonitors === 0 && (
        <div className="card mb-4 px-6 py-10 text-center">
          <p className="text-lg font-extrabold text-white">No monitors yet</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm font-medium text-secondary">
            Add your first website or API and PulseOps will start real checks.
            Uptime and charts will appear from actual monitoring results.
          </p>
          <button className="btn-primary mt-5" onClick={() => setAddMonitorOpen(true)}>
            <Plus size={17} strokeWidth={2.6} /> Add your first monitor
          </button>
        </div>
      )}

      {/* Overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Activity size={19} />} title="Total Monitors"
          value={String(totalMonitors)}
          delta={totalMonitors ? `${totalMonitors} total` : 'None yet'} deltaGood comparison={`vs. previous ${rangeLabel}`}
          spark={series.slice(-12).map((p) => p.checks)} sparkColor="#38bdf8"
        />
        <StatCard
          icon={<CheckCircle2 size={19} />} title="Online Monitors"
          value={String(online)} suffix={`/ ${totalMonitors}`}
          delta={totalMonitors ? `${Math.round((online / totalMonitors) * 100)}%` : '—'} deltaGood={totalMonitors > 0 && online === totalMonitors}
          comparison="currently responding normally"
          spark={series.slice(-12).map((p) => p.uptime ?? 0)} sparkColor="#34d399"
        />
        <StatCard
          icon={<AlertTriangle size={19} />} title="Active Incidents"
          value={String(overview?.activeIncidents ?? activeIncidents.length)}
          delta={activeIncidents.length > 0 ? `${activeIncidents.length} open` : 'All clear'}
          deltaGood={activeIncidents.length === 0}
          comparison="need your attention right now"
          spark={series.slice(-12).map((p) => p.downtimeMin)} sparkColor="#f87171"
        />
        <StatCard
          icon={<Gauge size={19} />} title="Overall Uptime"
          value={overallUptime === null ? '—' : overallUptime.toFixed(2)} suffix={overallUptime === null ? undefined : '%'}
          delta={overallUptime === null ? 'No data yet' : 'Live'} deltaGood={overallUptime !== null} comparison={`average over the ${rangeLabel}`}
          spark={series.slice(-12).map((p) => p.uptime ?? 0)} sparkColor="#a78bfa"
        />
      </div>

      {/* Main charts */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <ChartCard
          className="xl:col-span-3"
          title="Uptime Overview"
          subtitle={`Uptime percentage across all monitors · ${rangeLabel}`}
          right={<div className="flex gap-4"><LegendDot color="#34d399" label="All monitors" /></div>}
        >
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="uptimeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis domain={[96, 100]} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<ChartTooltip unit="%" />} />
                <Area type="monotone" dataKey="uptime" name="Uptime" stroke="#34d399" strokeWidth={2.5} fill="url(#uptimeFill)" connectNulls />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-2"
          title="Response Time"
          subtitle={`Average and p95 latency in ms · ${rangeLabel}`}
          right={<div className="flex gap-4"><LegendDot color="#fbbf24" label="Average" /><LegendDot color="#f472b6" label="p95" /></div>}
        >
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis tickLine={false} axisLine={false} unit="ms" />
                <Tooltip content={<ChartTooltip unit=" ms" />} />
                <Line type="monotone" dataKey="response" name="Average" stroke="#fbbf24" strokeWidth={2.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="p95" name="p95" stroke="#f472b6" strokeWidth={2.5} dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <ChartCard
          className="xl:col-span-2"
          title="Website Availability"
          subtitle={`Successful checks per period · ${rangeLabel}`}
          right={<LegendDot color="#38bdf8" label="Availability" />}
        >
          <div className="h-[248px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis domain={[96, 100]} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<ChartTooltip unit="%" />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="availability" name="Availability" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-3"
          title="Historical Performance"
          subtitle={`Downtime minutes vs. total checks · ${rangeLabel}`}
          right={<div className="flex gap-4"><LegendDot color="#f87171" label="Downtime (min)" /><LegendDot color="#a78bfa" label="Checks" /></div>}
        >
          <div className="h-[248px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} hide />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar yAxisId="right" dataKey="checks" name="Checks" fill="#a78bfa" fillOpacity={0.55} radius={[4, 4, 0, 0]} />
                <Bar yAxisId="left" dataKey="downtimeMin" name="Downtime (min)" fill="#f87171" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Monitor table + incidents */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="card animate-fadeUp overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-2 pt-6">
            <div>
              <h2 className="text-base font-bold text-white">Monitor Status</h2>
              <p className="mt-0.5 text-[13px] font-medium text-muted">
                {search.trim() ? `Filtered by “${search}”` : 'Live status of your most important monitors '}
              </p>
            </div>
            <Link to="/monitors" className="inline-flex items-center gap-1.5 text-sm font-bold text-white transition hover:gap-2.5">
              View all monitors <ArrowRight size={15} />
            </Link>
          </div>
          <MonitorTable monitors={visibleMonitors} compact />
        </section>

        <section className="card animate-fadeUp p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Recent Incidents</h2>
              <p className="mt-0.5 text-[13px] font-medium text-muted">Latest downtime and alerts</p>
            </div>
            <Link to="/incidents" className="inline-flex items-center gap-1.5 text-sm font-bold text-white transition hover:gap-2.5">
              View all <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {incidents.slice(0, 4).map((inc) => (
              <Link
                key={inc.id}
                to="/incidents"
                className="block rounded-2xl border border-line bg-card2 p-4 transition hover:border-[#3d3d3d]"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-bold leading-snug text-white">{inc.title}</p>
                  <StatusBadge status={inc.status} />
                </div>
                <p className="mt-2 text-[13px] font-medium text-secondary">
                  {inc.monitor} · {inc.startedAt}
                </p>
                <p className="mt-1 text-xs font-semibold text-muted">
                  Duration: {inc.duration} · View details →
                </p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Performance strip */}
      <section className="card animate-fadeUp mt-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Performance Summary</h2>
            <p className="mt-0.5 text-[13px] font-medium text-muted">Across all monitors · {rangeLabel}</p>
          </div>
          <Link to="/analytics" className="inline-flex items-center gap-1.5 text-sm font-bold text-white transition hover:gap-2.5">
            Open analytics <ArrowRight size={15} />
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {[
            { icon: <CheckCircle2 size={18} />, label: 'Uptime', value: performance?.uptime == null ? '—' : `${performance.uptime}%` },
            { icon: <AlertTriangle size={18} />, label: 'Downtime', value: performance?.downtime == null ? '—' : `${performance.downtime}%` },
            { icon: <Timer size={18} />, label: 'Avg. response', value: performance?.avgResponseTime == null ? '—' : `${Math.round(performance.avgResponseTime)} ms` },
            { icon: <Activity size={18} />, label: 'Total checks', value: (performance?.totalChecks ?? 0).toLocaleString() },
            { icon: <Gauge size={18} />, label: 'Mean time to recovery', value: performance?.mttrSeconds == null ? '—' : `${Math.round(performance.mttrSeconds / 60)} min` },
            { icon: <ShieldCheck size={18} />, label: 'SSL certificates', value: `${monitors.filter((m) => m.sslDaysLeft !== null).length} monitored` },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-card2 p-4">
              <span className="text-white">{s.icon}</span>
              <p className="mt-3 text-[22px] font-extrabold leading-none tracking-tight text-white">{s.value}</p>
              <p className="mt-1.5 text-xs font-semibold text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
