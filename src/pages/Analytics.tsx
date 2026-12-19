import { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DATE_RANGES, getSeries } from '../data/mock';
import { ChartCard, ChartTooltip, LegendDot, PageHeader, Select } from '../components/ui';

export default function Analytics() {
  const { dateRange, setDateRange, monitors, toast } = useApp();
  const series = useMemo(() => getSeries(dateRange), [dateRange]);
  const rangeLabel = { '24h': 'last 24 hours', '7d': 'last 7 days', '30d': 'last 30 days', '90d': 'last 90 days' }[dateRange];

  const totals = useMemo(() => ({
    avgUptime: series.reduce((s, p) => s + p.uptime, 0) / series.length,
    avgResponse: Math.round(series.reduce((s, p) => s + p.response, 0) / series.length),
    downtime: series.reduce((s, p) => s + p.downtimeMin, 0),
    checks: series.reduce((s, p) => s + p.checks, 0),
  }), [series]);

  const exportCsv = () => {
    const header = 'period,uptime_percent,avg_response_ms,p95_ms,downtime_minutes,checks';
    const rows = series.map((p) =>
      [p.label, p.uptime, p.response, p.p95, p.downtimeMin, p.checks].join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pulseops-analytics-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Report exported', `Analytics for the ${rangeLabel} downloaded as CSV.`);
  };

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle={`Uptime, response time and downtime trends for the ${rangeLabel}.`}
        actions={
          <>
            <Select ariaLabel="Analytics date range" value={dateRange}
              options={DATE_RANGES} onChange={setDateRange} />
            <button className="btn-primary" onClick={exportCsv}>
              <Download size={16} /> Export CSV
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Average uptime', value: `${totals.avgUptime.toFixed(2)}%`, note: rangeLabel },
          { label: 'Average response', value: `${totals.avgResponse} ms`, note: 'across all monitors' },
          { label: 'Total downtime', value: `${totals.downtime} min`, note: 'all monitors combined' },
          { label: 'Monitoring checks', value: totals.checks.toLocaleString(), note: 'completed in this period' },
        ].map((s) => (
          <div key={s.label} className="card card-hover animate-fadeUp p-5">
            <p className="text-sm font-semibold text-secondary">{s.label}</p>
            <p className="mt-2 text-[30px] font-extrabold leading-none tracking-tight text-white">{s.value}</p>
            <p className="mt-2 text-xs font-medium text-muted">{s.note}</p>
          </div>
        ))}
      </div>

      <ChartCard
        className="mt-4"
        title="Uptime Analytics"
        subtitle={`Uptime percentage per period · ${rangeLabel}`}
        right={<div className="flex gap-4"><LegendDot color="#34d399" label="All monitors" /><LegendDot color="#38bdf8" label="API Server" /></div>}
      >
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="analyticsUptime" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
              <YAxis domain={[96, 100]} tickLine={false} axisLine={false} unit="%" />
              <Tooltip content={<ChartTooltip unit="%" />} />
              <Area type="monotone" dataKey="uptime" name="All monitors" stroke="#34d399" strokeWidth={2.5} fill="url(#analyticsUptime)" />
              <Area type="monotone" dataKey="api" name="API Server" stroke="#38bdf8" strokeWidth={2.5} fill="#38bdf8" fillOpacity={0.07} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard
          title="Response Time Trends"
          subtitle="Average vs. p95 latency (ms)"
          right={<div className="flex gap-4"><LegendDot color="#fbbf24" label="Average" /><LegendDot color="#f472b6" label="p95" /></div>}
        >
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis tickLine={false} axisLine={false} unit="ms" />
                <Tooltip content={<ChartTooltip unit=" ms" />} />
                <Line type="monotone" dataKey="response" name="Average" stroke="#fbbf24" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="p95" name="p95" stroke="#f472b6" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Downtime History"
          subtitle="Minutes of downtime per period"
          right={<LegendDot color="#f87171" label="Downtime" />}
        >
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis tickLine={false} axisLine={false} unit="m" />
                <Tooltip content={<ChartTooltip unit=" min" />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="downtimeMin" name="Downtime" fill="#f87171" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <section className="card animate-fadeUp mt-4 overflow-hidden">
        <div className="px-6 pb-2 pt-6">
          <h2 className="text-base font-bold text-white">Performance by Monitor</h2>
          <p className="mt-0.5 text-[13px] font-medium text-muted">
            Ranked by 30-day uptime. Bars are coloured inside the chart area only.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th className="th">Monitor</th>
                <th className="th">Uptime (30d)</th>
                <th className="th w-[34%]">Uptime bar</th>
                <th className="th">Avg. response</th>
                <th className="th">Checks today</th>
              </tr>
            </thead>
            <tbody>
              {[...monitors].sort((a, b) => b.uptime30d - a.uptime30d).map((m, i) => (
                <tr key={m.id} className="border-b border-[#1c1c1c] transition last:border-0 hover:bg-card2">
                  <td className="td">
                    <span className="block font-bold text-white">{m.name}</span>
                    <span className="mt-0.5 block text-xs font-medium text-muted">{m.url}</span>
                  </td>
                  <td className="td"><span className="font-bold text-white">{m.uptime30d.toFixed(2)}%</span></td>
                  <td className="td">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#242424]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, ((m.uptime30d - 97) / 3) * 100)}%`,
                          background: ['#34d399', '#38bdf8', '#a78bfa', '#fbbf24', '#f472b6', '#2dd4bf', '#f87171', '#94a3b8'][i % 8],
                        }}
                      />
                    </div>
                  </td>
                  <td className="td"><span className="font-bold text-white">{m.responseTime ? `${m.responseTime} ms` : '—'}</span></td>
                  <td className="td font-medium">{m.checksToday.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
