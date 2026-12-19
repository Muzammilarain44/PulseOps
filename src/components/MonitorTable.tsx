import { useState } from 'react';
import {
  Eye, MoreHorizontal, Pause, Pencil, Play, RefreshCw, ShieldCheck, Trash2, X,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Monitor } from '../types';
import { errorMessage, useApp } from '../context/AppContext';
import { ChartTooltip, Dropdown, StatusBadge } from './ui';

export function MonitorDetailModal({ monitor, onClose }: { monitor: Monitor; onClose: () => void }) {
  const { checkMonitor, toast } = useApp();
  const data = monitor.spark.map((v, i) => ({ label: `${i * 5}m ago`, response: v }));
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose} role="dialog" aria-modal="true" aria-label={`${monitor.name} details`}>
      <div onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[640px] animate-fadeUp overflow-y-auto rounded-t-3xl border border-line bg-[#0d0d0d] p-6 shadow-pop sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-extrabold text-white">{monitor.name}</h2>
              <StatusBadge status={monitor.status} />
            </div>
            <p className="mt-1 break-all text-sm font-medium text-secondary">{monitor.url}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="icon-btn !h-9 !w-9"><X size={17} /></button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Response time', value: monitor.status === 'offline' || monitor.status === 'paused' ? '—' : `${monitor.responseTime} ms` },
            { label: 'Uptime (30d)', value: monitor.uptime30d === null ? '—' : `${monitor.uptime30d.toFixed(2)}%` },
            { label: 'Interval', value: monitor.interval },
            { label: 'Region', value: monitor.region },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-card p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{s.label}</p>
              <p className="mt-1.5 text-lg font-extrabold text-white">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-card p-4">
          <p className="mb-3 text-sm font-bold text-white">Response time — recent checks</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={3} />
                <YAxis tickLine={false} axisLine={false} unit="ms" />
                <Tooltip content={<ChartTooltip unit=" ms" />} />
                <Area type="monotone" dataKey="response" name="Response" stroke="#38bdf8"
                  strokeWidth={2.5} fill="#38bdf8" fillOpacity={0.14} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center gap-3">
            <ShieldCheck size={20} className="text-white" />
            <div>
              <p className="text-sm font-bold text-white">SSL certificate</p>
              <p className="text-[13px] font-medium text-secondary">
                {monitor.sslDaysLeft === null
                  ? 'Not applicable for this monitor type'
                  : monitor.sslDaysLeft <= 14
                    ? `Expires in ${monitor.sslDaysLeft} days — renew soon`
                    : `Valid · expires in ${monitor.sslDaysLeft} days`}
              </p>
            </div>
          </div>
          <span className="text-[13px] font-semibold text-muted">
            {monitor.checksToday.toLocaleString()} checks today
          </span>
        </div>

        <button
          className="btn-primary mt-6 w-full"
          disabled={monitor.status === 'paused'}
          onClick={async () => {
            try {
              await checkMonitor(monitor.id);
              toast('Check completed', `${monitor.name} was checked just now.`);
              onClose();
            } catch (err) { toast('Check failed', errorMessage(err)); }
          }}
        >
          <RefreshCw size={16} /> Check now
        </button>
      </div>
    </div>
  );
}

export default function MonitorTable({ monitors, compact = false }: { monitors: Monitor[]; compact?: boolean }) {
  const { deleteMonitor, pauseMonitor, resumeMonitor, checkMonitor, setEditingMonitor, toast } = useApp();
  const [detail, setDetail] = useState<Monitor | null>(null);

  if (monitors.length === 0) {
    return (
      <div className="px-6 py-14 text-center">
        <p className="text-base font-bold text-white">No monitors match your search</p>
        <p className="mt-1 text-sm font-medium text-muted">Try a different name, URL or filter.</p>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse">
          <thead>
            <tr className="border-b border-line">
              <th className="th">Monitor name</th>
              <th className="th">URL</th>
              <th className="th">Status</th>
              <th className="th">Response time</th>
              {!compact && <th className="th">Uptime (30d)</th>}
              <th className="th">Last checked</th>
              <th className="th text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {monitors.map((m) => (
              <tr key={m.id} className="border-b border-[#1c1c1c] transition last:border-0 hover:bg-card2">
                <td className="td">
                  <button onClick={() => setDetail(m)} className="text-left">
                    <span className="block font-bold text-white hover:underline">{m.name}</span>
                    <span className="mt-0.5 block text-xs font-medium text-muted">
                      {m.type} · every {m.interval} · {m.region}
                    </span>
                  </button>
                </td>
                <td className="td max-w-[240px] truncate font-medium">{m.url}</td>
                <td className="td"><StatusBadge status={m.status} /></td>
                <td className="td">
                  <span className="font-bold text-white">
                    {m.responseTime === null ? '—' : `${Math.round(m.responseTime)} ms`}
                  </span>
                </td>
                {!compact && (
                  <td className="td"><span className="font-bold text-white">{m.uptime30d === null ? '—' : `${m.uptime30d.toFixed(2)}%`}</span></td>
                )}
                <td className="td font-medium">{m.lastChecked}</td>
                <td className="td text-right">
                  <Dropdown width="w-56" trigger={
                    <button className="icon-btn !h-9 !w-9" aria-label={`Actions for ${m.name}`}>
                      <MoreHorizontal size={17} />
                    </button>
                  }>
                    {(close) => (
                      <>
                        <button className="menu-item" onClick={() => { setDetail(m); close(); }}>
                          <Eye size={16} /> View details
                        </button>
                        <button className="menu-item" onClick={() => { setEditingMonitor(m); close(); }}>
                          <Pencil size={16} /> Edit monitor
                        </button>
                        <button className="menu-item" disabled={m.status === 'paused'}
                          onClick={async () => {
                            close();
                            try {
                              await checkMonitor(m.id);
                              toast('Check completed', `${m.name} was checked just now.`);
                            } catch (err) { toast('Check failed', errorMessage(err)); }
                          }}>
                          <RefreshCw size={16} /> Check now
                        </button>
                        {m.status === 'paused' ? (
                          <button className="menu-item" onClick={async () => {
                            close();
                            try {
                              await resumeMonitor(m.id);
                              toast('Monitor resumed', `${m.name} is being monitored again.`);
                            } catch (err) { toast('Could not resume', errorMessage(err)); }
                          }}>
                            <Play size={16} /> Resume monitor
                          </button>
                        ) : (
                          <button className="menu-item" onClick={async () => {
                            close();
                            try {
                              await pauseMonitor(m.id);
                              toast('Monitor paused', `${m.name} will not be checked until you resume it.`);
                            } catch (err) { toast('Could not pause', errorMessage(err)); }
                          }}>
                            <Pause size={16} /> Pause monitor
                          </button>
                        )}
                        <div className="my-1.5 border-t border-line" />
                        <button className="menu-item !text-red-300 hover:!bg-red-500/10" onClick={async () => {
                          close();
                          if (!window.confirm(`Delete monitor "${m.name}"? Its history will also be deleted.`)) return;
                          try {
                            await deleteMonitor(m.id);
                            toast('Monitor deleted', `${m.name} has been removed.`);
                          } catch (err) { toast('Could not delete', errorMessage(err)); }
                        }}>
                          <Trash2 size={16} /> Delete monitor
                        </button>
                      </>
                    )}
                  </Dropdown>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail && <MonitorDetailModal monitor={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
