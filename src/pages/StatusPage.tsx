import { useEffect, useState } from 'react';
import { Copy, Mail, Plus, Trash2 } from 'lucide-react';
import { errorMessage, useApp } from '../context/AppContext';
import { statusPagesApi, type PublicStatus, type StatusPage as StatusPageModel } from '../api/statusPages';
import { Logo } from '../components/Layout';
import { PageHeader, StatusBadge } from '../components/ui';

const BAR_COLOR = ['bg-emerald-400', 'bg-amber-400', 'bg-red-500'];
const BAR_LABEL = ['Operational', 'Degraded performance', 'Outage'];

export default function StatusPage() {
  const { monitors, toast } = useApp();
  const [pages, setPages] = useState<StatusPageModel[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [publicData, setPublicData] = useState<PublicStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const selected = pages.find((p) => p.id === selectedId) ?? pages[0] ?? null;

  const loadPublic = async (page: StatusPageModel | null) => {
    if (!page) { setPublicData(null); return; }
    if (!page.isPublic) { setPublicData(null); return; }
    setPublicData(await statusPagesApi.public(page.slug));
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await statusPagesApi.list();
        setPages(list);
        setSelectedId(list[0]?.id ?? null);
        await loadPublic(list[0] ?? null);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPage = async (page: StatusPageModel) => {
    setSelectedId(page.id);
    setError('');
    try { await loadPublic(page); } catch (err) { setError(errorMessage(err)); }
  };

  const createPage = async () => {
    setBusy(true);
    try {
      const page = await statusPagesApi.create({
        title: 'PulseOps Status',
        description: 'Live status of our services.',
        is_public: true,
        monitor_ids: monitors.map((m) => m.id),
      });
      setPages((prev) => [...prev, page]);
      setSelectedId(page.id);
      await loadPublic(page);
      toast('Status page created', `Your public page is /status/${page.slug}.`);
    } catch (err) {
      toast('Could not create status page', errorMessage(err));
    } finally { setBusy(false); }
  };

  const syncMonitors = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await statusPagesApi.update(selected.id, {
        monitor_ids: monitors.map((m) => m.id),
      });
      setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      await loadPublic(updated);
      toast('Status page updated', 'All your current monitors are now listed.');
    } catch (err) {
      toast('Could not update status page', errorMessage(err));
    } finally { setBusy(false); }
  };

  const togglePublic = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await statusPagesApi.update(selected.id, { is_public: !selected.isPublic });
      setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      await loadPublic(updated);
      toast(updated.isPublic ? 'Status page is public' : 'Status page is private',
        updated.isPublic ? 'Anyone with the link can view it.' : 'The public link no longer works.');
    } catch (err) {
      toast('Could not update status page', errorMessage(err));
    } finally { setBusy(false); }
  };

  const deletePage = async () => {
    if (!selected || !window.confirm(`Delete status page "${selected.title}"?`)) return;
    setBusy(true);
    try {
      await statusPagesApi.remove(selected.id);
      const remaining = pages.filter((p) => p.id !== selected.id);
      setPages(remaining);
      setSelectedId(remaining[0]?.id ?? null);
      await loadPublic(remaining[0] ?? null);
      toast('Status page deleted', 'The public page has been removed.');
    } catch (err) {
      toast('Could not delete status page', errorMessage(err));
    } finally { setBusy(false); }
  };

  const publicMonitors = publicData?.services ?? [];
  const overall = !publicData
    ? { text: selected ? 'This page is private' : 'No status page yet', detail: selected ? 'Make it public to share it with your users.' : 'Create a status page to share live service status.', dot: 'bg-[#888]', border: 'border-line bg-white/5' }
    : publicData.overallStatus === 'partial_outage'
      ? { text: 'Partial outage', detail: 'One or more services are currently down.', dot: 'bg-red-500', border: 'border-red-500/30 bg-red-500/10' }
      : publicData.overallStatus === 'degraded'
        ? { text: 'Degraded performance', detail: 'Some services are slower than usual.', dot: 'bg-amber-400', border: 'border-amber-400/30 bg-amber-400/10' }
        : publicData.overallStatus === 'no_data'
          ? { text: 'No services listed yet', detail: 'Add monitors to this page to show their status.', dot: 'bg-[#888]', border: 'border-line bg-white/5' }
          : { text: 'All systems operational', detail: 'Every monitored service is responding normally.', dot: 'bg-emerald-400', border: 'border-emerald-400/30 bg-emerald-400/10' };

  const copyLink = async () => {
    if (!selected) return;
    const link = `${window.location.origin}${window.location.pathname}#/status/${selected.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      toast('Link copied', link);
    } catch {
      toast('Status page link', link);
    }
  };

  return (
    <div>
      <PageHeader
        title="Status Page"
        subtitle="A preview of the public page your users see. It updates from your monitors automatically."
        actions={
          <>
            {selected && (
              <>
                <button className="btn-ghost" onClick={copyLink}><Copy size={16} /> Copy public link</button>
                <button className="btn-ghost" onClick={togglePublic} disabled={busy}>
                  {selected.isPublic ? 'Make private' : 'Make public'}
                </button>
                <button className="btn-ghost" onClick={syncMonitors} disabled={busy}>
                  Sync monitors
                </button>
                <button className="btn-ghost !text-red-300" onClick={deletePage} disabled={busy}>
                  <Trash2 size={16} /> Delete
                </button>
              </>
            )}
            <button className="btn-primary" onClick={createPage} disabled={busy}>
              <Plus size={16} /> {pages.length ? 'New status page' : 'Create status page'}
            </button>
          </>
        }
      />

      {error && (
        <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm font-semibold text-red-200">{error}</div>
      )}
      {loading && <p className="mb-4 text-sm font-medium text-muted">Loading status pages…</p>}
      {pages.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {pages.map((page) => (
            <button key={page.id} onClick={() => void selectPage(page)}
              className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                selected?.id === page.id
                  ? 'border-white bg-white text-black'
                  : 'border-line bg-card text-secondary hover:border-[#3d3d3d] hover:text-white'
              }`}>
              {page.title}
            </button>
          ))}
        </div>
      )}

      {/* Public page preview */}
      <div className="animate-fadeUp overflow-hidden rounded-3xl border border-line bg-[#050505] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-5 sm:px-8">
          <Logo />
          <span className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-bold text-secondary">
            {selected ? `/status/${selected.slug}` : 'No status page yet'}
          </span>
        </div>

        <div className="mx-auto max-w-[860px] px-5 py-8 sm:px-8 sm:py-10">
          <div className={`rounded-3xl border px-6 py-7 text-center ${overall.border}`}>
            <span className={`mx-auto block h-3.5 w-3.5 animate-pulseDot rounded-full ${overall.dot}`} />
            <h2 className="mt-3.5 text-[26px] font-extrabold tracking-tight text-white sm:text-[30px]">
              {overall.text}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-secondary">{overall.detail}</p>
            <p className="mt-3 text-xs font-semibold text-muted">{publicData ? `Last updated ${new Date(publicData.updatedAt).toLocaleTimeString()}` : 'Live data from your backend'}</p>
          </div>

          <h3 className="mt-9 text-sm font-extrabold uppercase tracking-wider text-white">
            Services · last 90 days
          </h3>
          <div className="mt-4 divide-y divide-[#1c1c1c] rounded-3xl border border-line bg-card">
            {publicMonitors.map((m) => {
              const bars = m.history90d;
              return (
                <div key={m.name + m.url} className="px-5 py-5 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-bold text-white">{m.name}</p>
                      <p className="mt-0.5 text-[13px] font-medium text-muted">{m.url}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">{m.uptime30d === null ? 'No data yet' : `${m.uptime30d.toFixed(2)}% uptime`}</span>
                      <StatusBadge status={m.status as 'online' | 'offline' | 'degraded' | 'paused' | 'pending'} />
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
            {(publicData?.recentIncidents ?? []).slice(0, 3).map((inc) => (
              <div key={inc.id} className="rounded-3xl border border-line bg-card px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[15px] font-bold text-white">{inc.title}</p>
                  <StatusBadge status={inc.status} />
                </div>
                <p className="mt-2 text-sm font-medium leading-relaxed text-secondary">{inc.cause || 'We are investigating this incident.'}</p>
                <p className="mt-2.5 text-xs font-semibold text-muted">
                  {inc.monitor} · {inc.startedAt} · Duration {inc.duration}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-9 rounded-3xl border border-line bg-card px-6 py-7 text-center">
            <Mail size={26} className="mx-auto text-white" />
            <p className="mt-3 text-base font-bold text-white">Get status updates by email</p>
            <p className="mx-auto mt-1 max-w-md text-sm font-medium text-secondary">
              Email subscriptions are not yet supported by the backend, so this form is
              disabled for now. Nothing you enter here would be saved.
            </p>
            <div className="mx-auto mt-5 flex max-w-[460px] flex-col gap-2.5 sm:flex-row">
              <input className="input flex-1" type="email" placeholder="you@company.com"
                disabled aria-label="Email for status updates (not yet available)" />
              <button type="button" className="btn-primary shrink-0" disabled>Subscribe</button>
            </div>
          </div>

          <p className="mt-8 text-center text-xs font-medium text-muted">
            Powered by PulseOps · Historical uptime shown for the last 90 days
          </p>
        </div>
      </div>
    </div>
  );
}
