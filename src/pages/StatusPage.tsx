import { useState, type FormEvent } from 'react';
import { CheckCircle2, Copy, ExternalLink, Mail } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { statusBars } from '../data/mock';
import { Logo } from '../components/Layout';
import { PageHeader, StatusBadge } from '../components/ui';

const BAR_COLOR = ['bg-emerald-400', 'bg-amber-400', 'bg-red-500'];
const BAR_LABEL = ['Operational', 'Degraded performance', 'Outage'];

export default function StatusPage() {
  const { monitors, incidents, toast } = useApp();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const publicMonitors = monitors.filter((m) => m.status !== 'paused');
  const anyDown = publicMonitors.some((m) => m.status === 'offline');
  const anyDegraded = publicMonitors.some((m) => m.status === 'degraded');
  const overall = anyDown
    ? { text: 'Partial outage', detail: 'One service is currently down. We are working on it.', dot: 'bg-red-500', border: 'border-red-500/30 bg-red-500/10' }
    : anyDegraded
      ? { text: 'Degraded performance', detail: 'Some services are slower than usual.', dot: 'bg-amber-400', border: 'border-amber-400/30 bg-amber-400/10' }
      : { text: 'All systems operational', detail: 'Every monitored service is responding normally.', dot: 'bg-emerald-400', border: 'border-emerald-400/30 bg-emerald-400/10' };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText('https://status.pulseops.io');
      toast('Link copied', 'https://status.pulseops.io is on your clipboard.');
    } catch {
      toast('Status page link', 'https://status.pulseops.io');
    }
  };

  const subscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast('Enter a valid email', 'We need a correct email address to send status updates.');
      return;
    }
    setSubscribed(true);
    toast('Subscribed', `Status updates will be sent to ${email.trim()} (demo).`);
  };

  return (
    <div>
      <PageHeader
        title="Status Page"
        subtitle="A preview of the public page your users see. It updates from your monitors automatically."
        actions={
          <>
            <button className="btn-ghost" onClick={copyLink}><Copy size={16} /> Copy public link</button>
            <button className="btn-primary" onClick={() => toast('Preview mode', 'This is exactly how the public page will look once the backend is live.')}>
              <ExternalLink size={16} /> Open public page
            </button>
          </>
        }
      />

      {/* Public page preview */}
      <div className="animate-fadeUp overflow-hidden rounded-3xl border border-line bg-[#050505] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-5 sm:px-8">
          <Logo />
          <span className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-bold text-secondary">
            status.pulseops.io
          </span>
        </div>

        <div className="mx-auto max-w-[860px] px-5 py-8 sm:px-8 sm:py-10">
          <div className={`rounded-3xl border px-6 py-7 text-center ${overall.border}`}>
            <span className={`mx-auto block h-3.5 w-3.5 animate-pulseDot rounded-full ${overall.dot}`} />
            <h2 className="mt-3.5 text-[26px] font-extrabold tracking-tight text-white sm:text-[30px]">
              {overall.text}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-secondary">{overall.detail}</p>
            <p className="mt-3 text-xs font-semibold text-muted">Last updated just now · Demo data</p>
          </div>

          <h3 className="mt-9 text-sm font-extrabold uppercase tracking-wider text-white">
            Services · last 90 days
          </h3>
          <div className="mt-4 divide-y divide-[#1c1c1c] rounded-3xl border border-line bg-card">
            {publicMonitors.map((m, idx) => {
              const bars = statusBars(1000 + idx * 137);
              return (
                <div key={m.id} className="px-5 py-5 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-bold text-white">{m.name}</p>
                      <p className="mt-0.5 text-[13px] font-medium text-muted">{m.url}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">{m.uptime30d.toFixed(2)}% uptime</span>
                      <StatusBadge status={m.status} />
                    </div>
                  </div>
                  <div className="mt-4 flex gap-[2px]" role="img" aria-label={`${m.name} 90 day history`}>
                    {bars.map((b, i) => (
                      <span
                        key={i}
                        title={`${90 - i} days ago — ${BAR_LABEL[b]}`}
                        className={`h-8 min-w-0 flex-1 rounded-[2px] ${BAR_COLOR[b]} ${b === 0 ? 'opacity-80' : ''} transition hover:opacity-100`}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] font-semibold text-muted">
                    <span>90 days ago</span>
                    <span>Today</span>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="mt-9 text-sm font-extrabold uppercase tracking-wider text-white">Recent incidents</h3>
          <div className="mt-4 space-y-3">
            {incidents.slice(0, 3).map((inc) => (
              <div key={inc.id} className="rounded-3xl border border-line bg-card px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[15px] font-bold text-white">{inc.title}</p>
                  <StatusBadge status={inc.status} />
                </div>
                <p className="mt-2 text-sm font-medium leading-relaxed text-secondary">{inc.cause}</p>
                <p className="mt-2.5 text-xs font-semibold text-muted">
                  {inc.monitor} · {inc.startedAt} · Duration {inc.duration}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-9 rounded-3xl border border-line bg-card px-6 py-7 text-center">
            {subscribed ? (
              <>
                <CheckCircle2 size={30} className="mx-auto text-emerald-400" />
                <p className="mt-3 text-base font-bold text-white">You are subscribed</p>
                <p className="mt-1 text-sm font-medium text-secondary">
                  We will email {email} whenever a service goes down or recovers.
                </p>
              </>
            ) : (
              <>
                <Mail size={26} className="mx-auto text-white" />
                <p className="mt-3 text-base font-bold text-white">Get status updates by email</p>
                <p className="mt-1 text-sm font-medium text-secondary">
                  One email when an incident starts, one when it is resolved. No spam.
                </p>
                <form onSubmit={subscribe} className="mx-auto mt-5 flex max-w-[460px] flex-col gap-2.5 sm:flex-row">
                  <input
                    className="input flex-1" type="email" placeholder="you@company.com"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    aria-label="Email for status updates"
                  />
                  <button type="submit" className="btn-primary shrink-0">Subscribe</button>
                </form>
              </>
            )}
          </div>

          <p className="mt-8 text-center text-xs font-medium text-muted">
            Powered by PulseOps · Historical uptime shown for the last 90 days
          </p>
        </div>
      </div>
    </div>
  );
}
