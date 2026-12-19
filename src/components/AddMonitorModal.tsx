import { useState, type FormEvent } from 'react';
import { Activity, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MonitorType } from '../data/mock';

const TYPES: MonitorType[] = ['HTTPS', 'HTTP', 'API', 'Ping', 'Port', 'Keyword'];
const INTERVALS = ['30 sec', '1 min', '5 min', '10 min', '30 min'];
const REGIONS = ['Frankfurt', 'Virginia', 'Singapore', 'London', 'Sydney'];

export default function AddMonitorModal() {
  const { addMonitorOpen, setAddMonitorOpen, addMonitor, toast } = useApp();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState<MonitorType>('HTTPS');
  const [interval, setIntervalValue] = useState('1 min');
  const [region, setRegion] = useState('Frankfurt');
  const [error, setError] = useState('');

  if (!addMonitorOpen) return null;

  const close = () => { setAddMonitorOpen(false); setError(''); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    if (!name.trim()) return setError('Give your monitor a name, for example "Main Website".');
    if (!cleanUrl) return setError('Enter the website URL or host you want to monitor.');
    if ((type === 'HTTPS' || type === 'HTTP' || type === 'API' || type === 'Keyword') &&
        !/^https?:\/\/[^\s]+\.[^\s]+/i.test(cleanUrl)) {
      return setError('That URL does not look valid. Use a full address like https://example.com');
    }
    addMonitor({
      name: name.trim(),
      url: cleanUrl,
      type,
      status: 'online',
      responseTime: 140 + Math.round(Math.random() * 160),
      interval,
      region,
      sslDaysLeft: cleanUrl.startsWith('https://') ? 90 : null,
    });
    toast('Monitor added', `${name.trim()} is now being monitored every ${interval} (demo data).`);
    setName(''); setUrl(''); setType('HTTPS'); setIntervalValue('1 min'); setRegion('Frankfurt');
    close();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={close} role="dialog" aria-modal="true" aria-label="Add monitor">
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[560px] animate-fadeUp overflow-y-auto rounded-t-3xl border border-line bg-[#0d0d0d] p-6 shadow-pop sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-black">
              <Activity size={21} strokeWidth={2.4} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-white">Add a new monitor</h2>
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
            <label className="label" htmlFor="mon-url">Website URL</label>
            <input id="mon-url" className="input" placeholder="https://example.com"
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="mon-interval">Monitoring interval</label>
              <select id="mon-interval" className="input" value={interval}
                onChange={(e) => setIntervalValue(e.target.value)}>
                {INTERVALS.map((i) => <option key={i} className="bg-[#111]">{i}</option>)}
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
          <button type="button" onClick={close} className="btn-ghost flex-1">Cancel</button>
          <button type="submit" className="btn-primary flex-1">Start monitoring</button>
        </div>
        <p className="mt-3.5 text-center text-xs font-medium text-muted">
          Demo mode: the monitor is added locally. Live checks start when the backend is connected.
        </p>
      </form>
    </div>
  );
}
