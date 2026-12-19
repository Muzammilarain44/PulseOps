import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import MonitorTable from '../components/MonitorTable';
import { PageHeader, Select } from '../components/ui';

type StatusFilter = 'all' | 'online' | 'offline' | 'degraded' | 'paused';
type TypeFilter = 'all' | 'HTTPS' | 'HTTP' | 'API' | 'Ping' | 'Port' | 'Keyword';
type SortKey = 'name' | 'response' | 'uptime';

export default function Monitors() {
  const { monitors, search, setSearch, setAddMonitorOpen } = useApp();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [type, setType] = useState<TypeFilter>('all');
  const [sort, setSort] = useState<SortKey>('name');

  const counts = useMemo(() => ({
    all: monitors.length,
    online: monitors.filter((m) => m.status === 'online').length,
    offline: monitors.filter((m) => m.status === 'offline').length,
    degraded: monitors.filter((m) => m.status === 'degraded').length,
    paused: monitors.filter((m) => m.status === 'paused').length,
  }), [monitors]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = monitors.filter((m) =>
      (status === 'all' || m.status === status) &&
      (type === 'all' || m.type === type) &&
      (!q || m.name.toLowerCase().includes(q) || m.url.toLowerCase().includes(q)),
    );
    return [...list].sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'response' ? (a.responseTime || 9999) - (b.responseTime || 9999)
          : b.uptime30d - a.uptime30d,
    );
  }, [monitors, search, status, type, sort]);

  const tabs: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: `All (${counts.all})` },
    { value: 'online', label: `Online (${counts.online})` },
    { value: 'offline', label: `Offline (${counts.offline})` },
    { value: 'degraded', label: `Degraded (${counts.degraded})` },
    { value: 'paused', label: `Paused (${counts.paused})` },
  ];

  return (
    <div>
      <PageHeader
        title="Monitors"
        subtitle="Every website, API and service you are watching, in one place."
        actions={
          <button className="btn-primary" onClick={() => setAddMonitorOpen(true)}>
            <Plus size={17} strokeWidth={2.6} /> Add monitor
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setStatus(t.value)}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
              status === t.value
                ? 'border-white bg-white text-black'
                : 'border-line bg-card text-secondary hover:border-[#3d3d3d] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="card animate-fadeUp overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4 sm:p-5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or URL…"
              aria-label="Search monitors"
              className="input !pl-10"
            />
          </div>
          <Select
            ariaLabel="Filter by type" value={type} onChange={setType}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'HTTPS', label: 'HTTPS' }, { value: 'HTTP', label: 'HTTP' },
              { value: 'API', label: 'API' }, { value: 'Ping', label: 'Ping' },
              { value: 'Port', label: 'Port' }, { value: 'Keyword', label: 'Keyword' },
            ]}
          />
          <Select
            ariaLabel="Sort monitors" value={sort} onChange={setSort}
            options={[
              { value: 'name', label: 'Sort: Name' },
              { value: 'response', label: 'Sort: Fastest first' },
              { value: 'uptime', label: 'Sort: Highest uptime' },
            ]}
          />
        </div>

        <MonitorTable monitors={visible} />

        <div className="border-t border-line px-5 py-4">
          <p className="text-[13px] font-medium text-muted">
            Showing <span className="font-bold text-white">{visible.length}</span> of{' '}
            <span className="font-bold text-white">{monitors.length}</span> monitors ·
            Click a monitor name for details, SSL status and its response-time chart.
          </p>
        </div>
      </section>
    </div>
  );
}
