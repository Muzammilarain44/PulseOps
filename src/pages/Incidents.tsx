import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, Clock3 } from 'lucide-react';
import { errorMessage, useApp } from '../context/AppContext';
import { PageHeader, StatusBadge } from '../components/ui';

type Filter = 'all' | 'active' | 'acknowledged' | 'resolved';

const SEVERITY = {
  critical: 'border-red-500/30 bg-red-500/10 text-red-300',
  major: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  minor: 'border-line bg-white/5 text-secondary',
} as const;

export default function Incidents() {
  const { incidents, acknowledgeIncident, resolveIncident, toast } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(incidents[0]?.id ?? null);

  const counts = useMemo(() => ({
    all: incidents.length,
    active: incidents.filter((i) => i.status === 'active').length,
    acknowledged: incidents.filter((i) => i.status === 'acknowledged').length,
    resolved: incidents.filter((i) => i.status === 'resolved').length,
  }), [incidents]);

  const visible = incidents.filter((i) => filter === 'all' || i.status === filter);

  const tabs: { value: Filter; label: string }[] = [
    { value: 'all', label: `All incidents (${counts.all})` },
    { value: 'active', label: `Active (${counts.active})` },
    { value: 'acknowledged', label: `Acknowledged (${counts.acknowledged})` },
    { value: 'resolved', label: `Resolved (${counts.resolved})` },
  ];

  return (
    <div>
      <PageHeader
        title="Incidents"
        subtitle="Downtime, slow responses and certificate warnings — with a full timeline for each one."
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Open right now', value: counts.active + counts.acknowledged, note: 'active + acknowledged' },
          { label: 'Resolved this month', value: counts.resolved, note: 'recovered automatically or manually' },
          { label: 'Total incidents', value: counts.all, note: 'recorded from real monitoring checks' },
        ].map((s) => (
          <div key={s.label} className="card card-hover animate-fadeUp p-5">
            <p className="text-sm font-semibold text-secondary">{s.label}</p>
            <p className="mt-2 text-[32px] font-extrabold leading-none text-white">{s.value}</p>
            <p className="mt-2 text-xs font-medium text-muted">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilter(t.value)}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
              filter === t.value
                ? 'border-white bg-white text-black'
                : 'border-line bg-card text-secondary hover:border-[#3d3d3d] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.length === 0 && (
          <div className="card animate-fadeUp px-6 py-14 text-center">
            <CheckCircle2 size={34} className="mx-auto text-white" />
            <p className="mt-3 text-base font-bold text-white">Nothing here</p>
            <p className="mt-1 text-sm font-medium text-muted">No incidents in this category.</p>
          </div>
        )}

        {visible.map((inc) => {
          const open = openId === inc.id;
          return (
            <article key={inc.id} className="card animate-fadeUp overflow-hidden">
              <button
                className="flex w-full flex-wrap items-center gap-4 px-5 py-5 text-left transition hover:bg-card2 sm:px-6"
                onClick={() => setOpenId(open ? null : inc.id)}
                aria-expanded={open}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                  inc.status === 'resolved'
                    ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                    : inc.status === 'active'
                      ? 'border-red-500/25 bg-red-500/10 text-red-300'
                      : 'border-amber-400/25 bg-amber-400/10 text-amber-300'
                }`}>
                  {inc.status === 'resolved' ? <CheckCircle2 size={20} /> : <Clock3 size={20} />}
                </span>
                <span className="min-w-[220px] flex-1">
                  <span className="block text-[15px] font-bold text-white">{inc.title}</span>
                  <span className="mt-1 block text-[13px] font-medium text-secondary">
                    {inc.monitor} · Started {inc.startedAt}
                    {inc.resolvedAt ? ` · Resolved ${inc.resolvedAt}` : ''}
                  </span>
                </span>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${SEVERITY[inc.severity]}`}>
                  {inc.severity}
                </span>
                <span className="hidden text-sm font-bold text-white sm:block">{inc.duration}</span>
                <StatusBadge status={inc.status} />
                <ChevronDown size={18} className={`text-secondary transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>

              {open && (
                <div className="border-t border-line px-5 py-6 sm:px-6">
                  <div className="grid grid-cols-1 gap-7 lg:grid-cols-5">
                    <div className="lg:col-span-2">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">What happened</h3>
                      <p className="mt-2.5 text-sm font-medium leading-relaxed text-secondary">{inc.cause}</p>
                      <dl className="mt-5 space-y-2.5 text-sm">
                        {[
                          ['Incident ID', `#${inc.id.slice(0, 8)}`],
                          ['Affected monitor', inc.monitor],
                          ['Started', inc.startedAt],
                          ['Duration', inc.duration],
                        ].map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-4 border-b border-[#1c1c1c] pb-2.5">
                            <dt className="font-medium text-muted">{k}</dt>
                            <dd className="font-bold text-white">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      {inc.status !== 'resolved' && (
                        <div className="mt-6 flex flex-wrap gap-2.5">
                          {inc.status === 'active' && (
                            <button className="btn-ghost" onClick={async () => {
                              try {
                                await acknowledgeIncident(inc.id);
                                toast('Incident acknowledged', 'The incident is marked as acknowledged.');
                              } catch (err) { toast('Could not acknowledge', errorMessage(err)); }
                            }}>
                              Acknowledge
                            </button>
                          )}
                          <button className="btn-primary" onClick={async () => {
                            try {
                              await resolveIncident(inc.id);
                              toast('Incident resolved', `${inc.monitor} incident marked as resolved.`);
                            } catch (err) { toast('Could not resolve', errorMessage(err)); }
                          }}>
                            Mark as resolved
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-3">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">Timeline</h3>
                      <ol className="mt-4 space-y-0">
                        {inc.timeline.map((event, idx) => (
                          <li key={idx} className="relative flex gap-4 pb-6 last:pb-0">
                            {idx < inc.timeline.length - 1 && (
                              <span className="absolute left-[7px] top-5 h-[calc(100%-16px)] w-px bg-[#2c2c2c]" />
                            )}
                            <span className={`relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-black ${
                              idx === inc.timeline.length - 1 && inc.status === 'resolved'
                                ? 'bg-emerald-400'
                                : 'bg-white'
                            }`} />
                            <div>
                              <p className="text-sm font-bold text-white">
                                {event.title}
                                <span className="ml-2.5 text-xs font-semibold text-muted">{event.time}</span>
                              </p>
                              <p className="mt-1 text-sm font-medium leading-relaxed text-secondary">{event.detail}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
