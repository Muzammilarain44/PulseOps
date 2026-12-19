import { useEffect, useState, type FormEvent } from 'react';
import { Activity, X } from 'lucide-react';
import { errorMessage, useApp } from '../context/AppContext';
import type { MonitorType } from '../types';

// Backend-supported types only. Ping/ICMP is intentionally not offered:
// the backend does not implement it and we do not fake it.
const TYPES: MonitorType[] = ['HTTPS', 'HTTP', 'API', 'Keyword', 'Port'];
const INTERVALS: { label: string; seconds: number }[] = [
  { label: '30 sec', seconds: 30 },
  { label: '1 min', seconds: 60 },
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
  { label: '30 min', seconds: 1800 },
];
const REGIONS = ['Frankfurt', 'Virginia', 'Singapore', 'London', 'Sydney'];

export default function AddMonitorModal() {
  const {
    addMonitorOpen, setAddMonitorOpen, editingMonitor, setEditingMonitor,
    createMonitor, updateMonitor, toast,
  } = useApp();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState<MonitorType>('HTTPS');
  const [interval, setIntervalSeconds] = useState(300);
  const [region, setRegion] = useState('Frankfurt');
  const [keyword, setKeyword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const open = addMonitorOpen || editingMonitor !== null;

  useEffect(() => {
    if (editingMonitor) {
      setName(editingMonitor.name);
      setUrl(editingMonitor.url);
      setType(editingMonitor.type);
      setIntervalSeconds(editingMonitor.intervalSeconds);
      setRegion(editingMonitor.region);
      setKeyword(editingMonitor.keyword ?? '');
      setError('');
    }
  }, [editingMonitor]);

  if (!open) return null;

  const close = () => {
    setAddMonitorOpen(false);
    setEditingMonitor(null);
    setError('');
    if (!editingMonitor) {
      setName(''); setUrl(''); setType('HTTPS');
      setIntervalSeconds(300); setRegion('Frankfurt'); setKeyword('');
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    if (!name.trim()) return setError('Give your monitor a name, for example "Main Website".');
    if (!cleanUrl) return setError('Enter the website URL or host you want to monitor.');
    if (type !== 'Port' && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(cleanUrl)) {
      return setError('That URL does not look valid. Use a full address like https://example.com');
    }
    if (type === 'Keyword' && !keyword.trim()) {
      return setError('Enter the keyword that must appear on the page.');
    }
    setBusy(true);
    setError('');
    try {
      const input = {
        name: name.trim(),
        url: cleanUrl,
        monitor_type: type.toLowerCase(),
        monitoring_interval: interval,
        region,
        keyword: type === 'Keyword' ? keyword.trim() : null,
      };
      if (editingMonitor) {
        await updateMonitor(editingMonitor.id, input);
        toast('Monitor updated', `${name.trim()} changes were saved.`);
      } else {
        const created = await createMonitor(input);
        toast('Monitor added',
          `${created.name} is now being monitored every ${created.interval}. First check: ${created.status}.`);
      }
      close();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={close} role="dialog" aria-modal="true" aria-label={editingMonitor ? 'Edit monitor' : 'Add monitor'}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[560px] animate-fadeUp overflow-y-auto rounded-t-3xl border border-line bg-[#0d0d0d] p-6 shadow-pop sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-black">
              <Activity size={21} strokeWidth={2.4} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {editingMonitor ? 'Edit monitor' : 'Add a new monitor'}
              </h2>
              <p className="text-[13px] font-medium text-muted">We will check it on the interval you choose.</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close"
            className="icon-btn !h-9 !w-9"><X size={17} /></button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="mon-name">Monitor name</label>
            <input id="mon-name" className="input" placeholder="e.g. Main Website"
              value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="mon-url">{type === 'Port' ? 'Host and port' : 'Website URL'}</label>
            <input id="mon-url" className="input"
              placeholder={type === 'Port' ? 'db.example.com:5432' : 'https://example.com'}
              value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />
          </div>
          <div>
            <span className="label">Monitor type</span>
            <div className="flex flex-wrap gap-2">
              {TYPES.map((t) => (
                <button key={t} type="button" onClick={() => setType(t)}
                  className={`rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition ${
                    type === t
                      ? 'border-white bg-white text-black'
                      : 'border-line bg-transparent text-secondary hover:border-[#3d3d3d] hover:text-white'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          {type === 'Keyword' && (
            <div>
              <label className="label" htmlFor="mon-keyword">Keyword that must appear</label>
              <input id="mon-keyword" className="input" placeholder="e.g. Welcome"
                value={keyword} onChange={(e) => setKeyword(e.target.value)} />
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="mon-interval">Monitoring interval</label>
              <select id="mon-interval" className="input" value={interval}
                onChange={(e) => setIntervalSeconds(Number(e.target.value))}>
                {INTERVALS.map((i) => (
                  <option key={i.seconds} value={i.seconds} className="bg-[#111]">{i.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="mon-region">Check region</label>
              <select id="mon-region" className="input" value={region}
                onChange={(e) => setRegion(e.target.value)}>
                {REGIONS.map((r) => <option key={r} className="bg-[#111]">{r}</option>)}
              </select>
            </div>
          </div>
          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-200">
              {error}
            </p>
          )}
        </div>

        <div className="mt-7 flex gap-2.5">
          <button type="button" onClick={close} className="btn-ghost flex-1" disabled={busy}>Cancel</button>
          <button type="submit" className="btn-primary flex-1" disabled={busy}>
            {busy ? 'Saving…' : editingMonitor ? 'Save changes' : 'Start monitoring'}
          </button>
        </div>
      </form>
    </div>
  );
}
