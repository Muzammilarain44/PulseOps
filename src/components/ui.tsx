import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import type { IncidentStatus, MonitorStatus } from '../types';
import { useApp } from '../context/AppContext';

/* ---------- Status badge ---------- */
const STATUS_STYLE: Record<string, { dot: string; text: string; bg: string; label: string }> = {
  online: { dot: 'bg-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-400/10 border-emerald-400/25', label: 'Online' },
  offline: { dot: 'bg-red-500', text: 'text-red-300', bg: 'bg-red-500/10 border-red-500/25', label: 'Offline' },
  degraded: { dot: 'bg-amber-400', text: 'text-amber-300', bg: 'bg-amber-400/10 border-amber-400/25', label: 'Degraded' },
  paused: { dot: 'bg-[#888]', text: 'text-secondary', bg: 'bg-white/5 border-line', label: 'Paused' },
  pending: { dot: 'bg-[#888]', text: 'text-secondary', bg: 'bg-white/5 border-line', label: 'Pending' },
  active: { dot: 'bg-red-500', text: 'text-red-300', bg: 'bg-red-500/10 border-red-500/25', label: 'Active' },
  acknowledged: { dot: 'bg-amber-400', text: 'text-amber-300', bg: 'bg-amber-400/10 border-amber-400/25', label: 'Acknowledged' },
  resolved: { dot: 'bg-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-400/10 border-emerald-400/25', label: 'Resolved' },
};

export function StatusBadge({ status }: { status: MonitorStatus | IncidentStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${s.bg} ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === 'online' || status === 'active' ? 'animate-pulseDot' : ''}`} />
      {s.label}
    </span>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-white">{title}</h1>
        <p className="mt-1 text-sm font-medium text-secondary">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/* ---------- Stat card with sparkline ---------- */
export function StatCard({
  icon, title, value, suffix, delta, deltaGood, comparison, spark, sparkColor,
}: {
  icon: ReactNode; title: string; value: string; suffix?: string;
  delta: string; deltaGood: boolean; comparison: string;
  spark: number[]; sparkColor: string;
}) {
  const data = spark.map((v, i) => ({ i, v }));
  return (
    <div className="card card-hover animate-fadeUp p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card2 text-white">
          {icon}
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${
          deltaGood
            ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
            : 'border-red-500/25 bg-red-500/10 text-red-300'
        }`}>
          {deltaGood ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          {delta}
        </span>
      </div>
      <p className="mt-4 text-sm font-semibold text-secondary">{title}</p>
      <p className="mt-1 text-[34px] font-extrabold leading-none tracking-tight text-white">
        {value}
        {suffix && <span className="ml-1 text-lg font-bold text-secondary">{suffix}</span>}
      </p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="text-xs font-medium text-muted">{comparison}</p>
        <div className="h-9 w-24 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
              <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
              <Area type="monotone" dataKey="v" stroke={sparkColor} strokeWidth={2}
                fill={sparkColor} fillOpacity={0.14} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/* ---------- Chart card wrapper ---------- */
export function ChartCard({
  title, subtitle, right, children, className = '',
}: {
  title: string; subtitle: string; right?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`card animate-fadeUp p-5 sm:p-6 ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">{title}</h2>
          <p className="mt-0.5 text-[13px] font-medium text-muted">{subtitle}</p>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

/* ---------- Dropdown (click-outside aware) ---------- */
export function Dropdown({
  trigger, children, align = 'right', width = 'w-72',
}: {
  trigger: ReactNode; children: (close: () => void) => ReactNode;
  align?: 'left' | 'right'; width?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-[calc(100%+8px)] z-50 ${width} animate-fadeUp rounded-2xl border border-line bg-[#101010] p-2 shadow-pop`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/* ---------- Select ---------- */
export function Select<T extends string>({
  value, options, onChange, ariaLabel,
}: {
  value: T; options: { value: T; label: string }[];
  onChange: (v: T) => void; ariaLabel: string;
}) {
  return (
    <div className="relative">
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="appearance-none rounded-xl border border-line bg-card py-2.5 pl-3.5 pr-9 text-sm font-semibold text-white outline-none transition hover:border-[#3d3d3d] focus:border-white/60"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#111]">{o.label}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-secondary" />
    </div>
  );
}

/* ---------- Toggle switch ---------- */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-white' : 'bg-[#333]'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${checked ? 'left-[22px] bg-black' : 'left-0.5 bg-white'}`} />
    </button>
  );
}

/* ---------- Toasts ---------- */
export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[min(360px,calc(100vw-40px))] flex-col gap-2.5">
      {toasts.map((t) => (
        <div key={t.id} className="animate-toastIn rounded-2xl border border-line bg-[#141414] px-4 py-3.5 shadow-pop">
          <p className="text-sm font-bold text-white">{t.title}</p>
          {t.detail && <p className="mt-0.5 text-[13px] font-medium text-secondary">{t.detail}</p>}
        </div>
      ))}
    </div>
  );
}

/* ---------- Chart tooltip (monochrome shell, coloured series) ---------- */
export function ChartTooltip({ active, payload, label, unit = '' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-[#141414] px-3.5 py-2.5 shadow-pop">
      <p className="mb-1.5 text-xs font-bold text-white">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-xs font-semibold text-secondary">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          {p.name}: <span className="text-white">{p.value}{unit}</span>
        </p>
      ))}
    </div>
  );
}
