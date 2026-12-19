import { useState, type FormEvent } from 'react';
import { Bell, CreditCard, KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, Toggle } from '../components/ui';

function Section({
  icon, title, subtitle, children,
}: {
  icon: React.ReactNode; title: string; subtitle: string; children: React.ReactNode;
}) {
  return (
    <section className="card animate-fadeUp p-6 sm:p-7">
      <div className="flex items-start gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card2 text-white">
          {icon}
        </span>
        <div>
          <h2 className="text-base font-bold text-white">{title}</h2>
          <p className="mt-0.5 text-[13px] font-medium text-muted">{subtitle}</p>
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function Settings() {
  const { userName, setUserName, toast } = useApp();
  const [name, setName] = useState(userName);
  const [email, setEmail] = useState('muzammil@pulseops.io');
  const [timezone, setTimezone] = useState('Asia/Karachi (PKT)');
  const [company, setCompany] = useState('PulseOps');
  const [plan, setPlan] = useState('Pro — 50 monitors');

  const [notifyDown, setNotifyDown] = useState(true);
  const [notifyUp, setNotifyUp] = useState(true);
  const [notifySsl, setNotifySsl] = useState(true);
  const [notifySlow, setNotifySlow] = useState(false);
  const [weeklyReport, setWeeklyReport] = useState(true);
  const [twoFactor, setTwoFactor] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const saveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast('Name is required', 'Your name appears in the sidebar and alerts.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast('Enter a valid email', 'Alerts are sent to this address.');
    setUserName(name.trim());
    toast('Profile saved', 'Your name, email and timezone have been updated (demo).');
  };

  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    if (!currentPw) return toast('Enter your current password', 'We need it to confirm this change.');
    if (newPw.length < 8) return toast('Password too short', 'Use at least 8 characters.');
    if (newPw !== confirmPw) return toast('Passwords do not match', 'Type the new password the same way twice.');
    setCurrentPw(''); setNewPw(''); setConfirmPw('');
    toast('Password updated', 'Your new password is active (demo — no real account yet).');
  };

  const toggles: { label: string; detail: string; value: boolean; set: (v: boolean) => void }[] = [
    { label: 'Monitor goes down', detail: 'Email me the moment a check fails twice in a row.', value: notifyDown, set: setNotifyDown },
    { label: 'Monitor recovers', detail: 'Email me when a down monitor comes back online.', value: notifyUp, set: setNotifyUp },
    { label: 'SSL certificate expiring', detail: 'Warn me 14, 7 and 3 days before a certificate expires.', value: notifySsl, set: setNotifySsl },
    { label: 'Slow response time', detail: 'Alert me when response time stays above 500 ms.', value: notifySlow, set: setNotifySlow },
    { label: 'Weekly uptime report', detail: 'A short summary of uptime and incidents every Monday.', value: weeklyReport, set: setWeeklyReport },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Profile, account, notifications and security — everything about your PulseOps workspace."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section icon={<UserRound size={19} />} title="Profile settings"
          subtitle="How your name and contact details appear across PulseOps.">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-2xl font-extrabold text-black">
                {name.trim().charAt(0).toUpperCase() || 'M'}
              </span>
              <div>
                <button type="button" className="btn-ghost !px-3.5 !py-2 text-[13px]"
                  onClick={() => toast('Avatar upload', 'Photo upload arrives with the backend. Your initial is used for now.')}>
                  Change avatar
                </button>
                <p className="mt-1.5 text-xs font-medium text-muted">PNG or JPG, square works best.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="set-name">Full name</label>
                <input id="set-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="set-email">Email address</label>
                <input id="set-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="set-company">Company / workspace</label>
                <input id="set-company" className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="set-tz">Timezone</label>
                <select id="set-tz" className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {['Asia/Karachi (PKT)', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'Asia/Singapore']
                    .map((tz) => <option key={tz} className="bg-[#111]">{tz}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" className="btn-primary">Save profile</button>
          </form>
        </Section>

        <Section icon={<CreditCard size={19} />} title="Account settings"
          subtitle="Your plan, usage and billing details.">
          <div className="rounded-2xl border border-line bg-card2 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-extrabold text-white">{plan}</p>
                <p className="mt-0.5 text-[13px] font-medium text-secondary">
                  30-second checks · 5 regions · SSL monitoring · Public status page
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-black">CURRENT</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                { label: 'Monitors', value: '8 / 50' },
                { label: 'Checks today', value: '10,485' },
                { label: 'Team seats', value: '1 / 5' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-card px-2 py-3">
                  <p className="text-base font-extrabold text-white">{s.value}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-muted">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {['Free — 10 monitors', 'Pro — 50 monitors', 'Business — 200 monitors'].map((p) => (
              <button
                key={p}
                onClick={() => { setPlan(p); toast('Plan changed', `You are now on ${p} (demo — no payment taken).`); }}
                className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                  plan === p
                    ? 'border-white bg-white text-black'
                    : 'border-line text-secondary hover:border-[#3d3d3d] hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[13px] font-medium leading-relaxed text-muted">
            Billing is not connected in this frontend demo. No card is charged and no
            payment details are collected.
          </p>
        </Section>

        <Section icon={<Bell size={19} />} title="Notification preferences"
          subtitle="Choose exactly which events should reach your inbox.">
          <div className="divide-y divide-[#1c1c1c]">
            {toggles.map((t) => (
              <div key={t.label} className="flex items-center justify-between gap-5 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-bold text-white">{t.label}</p>
                  <p className="mt-0.5 text-[13px] font-medium text-muted">{t.detail}</p>
                </div>
                <Toggle checked={t.value} onChange={(v) => {
                  t.set(v);
                  toast(v ? 'Notification on' : 'Notification off', t.label);
                }} label={t.label} />
              </div>
            ))}
          </div>
        </Section>

        <Section icon={<ShieldCheck size={19} />} title="Security settings"
          subtitle="Password and sign-in protection for your account.">
          <form onSubmit={savePassword} className="space-y-4">
            <div>
              <label className="label" htmlFor="pw-current">Current password</label>
              <input id="pw-current" className="input" type="password" autoComplete="current-password"
                value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="pw-new">New password</label>
                <input id="pw-new" className="input" type="password" autoComplete="new-password"
                  value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 8 characters" />
              </div>
              <div>
                <label className="label" htmlFor="pw-confirm">Confirm new password</label>
                <input id="pw-confirm" className="input" type="password" autoComplete="new-password"
                  value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Repeat it exactly" />
              </div>
            </div>
            <button type="submit" className="btn-primary">
              <KeyRound size={16} /> Update password
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between gap-5 border-t border-line pt-5">
            <div>
              <p className="text-sm font-bold text-white">Two-factor authentication</p>
              <p className="mt-0.5 text-[13px] font-medium text-muted">
                Require a code from your authenticator app when signing in.
              </p>
            </div>
            <Toggle checked={twoFactor} label="Two-factor authentication" onChange={(v) => {
              setTwoFactor(v);
              toast(v ? 'Two-factor enabled' : 'Two-factor disabled',
                v ? 'You will be asked for a code at next sign-in (demo).' : 'Sign-in now uses password only (demo).');
            }} />
          </div>
        </Section>
      </div>
    </div>
  );
}
