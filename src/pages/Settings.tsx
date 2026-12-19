import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Bell, CreditCard, KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { errorMessage, useApp } from '../context/AppContext';
import { settingsApi } from '../api/settings';
import type { NotificationPrefs } from '../api/notifications';
import { PageHeader, Toggle } from '../components/ui';

function Section({
  icon, title, subtitle, children,
}: {
  icon: ReactNode; title: string; subtitle: string; children: ReactNode;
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

const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export default function Settings() {
  const { user, setUser, monitors, toast } = useApp();
  const [name, setName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [timezone, setTimezone] = useState('Asia/Karachi (PKT)');
  const [company, setCompany] = useState('PulseOps');
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  useEffect(() => {
    settingsApi.notificationPrefs()
      .then(setPrefs)
      .catch((err) => toast('Could not load notification preferences', errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast('Name is required', 'Your name appears in the sidebar and alerts.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return toast('Enter a valid email', 'Alerts are sent to this address.');
    }
    try {
      setUser(await settingsApi.updateProfile({ full_name: name.trim(), email: email.trim() }));
      toast('Profile saved', 'Your name and email have been updated.');
    } catch (err) {
      toast('Could not save profile', errorMessage(err));
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPw) return toast('Enter your current password', 'We need it to confirm this change.');
    if (newPw.length < 8) return toast('Password too short', 'Use at least 8 characters.');
    if (newPw !== confirmPw) return toast('Passwords do not match', 'Type the new password the same way twice.');
    try {
      await settingsApi.changePassword(currentPw, newPw);
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      toast('Password updated', 'Other sessions have been signed out for security.');
    } catch (err) {
      toast('Could not update password', errorMessage(err));
    }
  };

  const togglePref = async (key: keyof NotificationPrefs, value: boolean, label: string) => {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    try {
      setPrefs(await settingsApi.updateNotificationPrefs({ [snake(key)]: value }));
      toast(value ? 'Notification on' : 'Notification off', label);
    } catch (err) {
      setPrefs(previous);
      toast('Could not save preference', errorMessage(err));
    }
  };

  const toggles: { key: keyof NotificationPrefs; label: string; detail: string }[] = [
    { key: 'incidentAlerts', label: 'Monitor goes down', detail: 'Alert me when an incident opens after confirmed failures.' },
    { key: 'recoveryAlerts', label: 'Monitor recovers', detail: 'Alert me when a down monitor comes back online.' },
    { key: 'sslExpiryAlerts', label: 'SSL certificate expiring', detail: 'Warn me 30, 14 and 7 days before a certificate expires.' },
    { key: 'slowResponseAlerts', label: 'Slow response time', detail: 'Alert me when response time is above 500 ms.' },
    { key: 'emailNotifications', label: 'Email notifications', detail: 'Also send alerts by email when an email provider is configured on the backend.' },
    { key: 'weeklyReport', label: 'Weekly uptime report', detail: 'Preference is saved. Weekly report sending is not yet implemented on the backend.' },
  ];

  const checksToday = monitors.reduce((sum, m) => sum + m.checksToday, 0);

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
                <button type="button" className="btn-ghost !px-3.5 !py-2 text-[13px]" disabled
                  title="Avatar upload is not yet supported by the backend">
                  Change avatar
                </button>
                <p className="mt-1.5 text-xs font-medium text-muted">
                  Avatar upload is not yet supported — your initial is used.
                </p>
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
                <input id="set-company" className="input" value={company}
                  onChange={(e) => setCompany(e.target.value)} disabled
                  title="Workspace settings are not yet supported by the backend" />
                <p className="mt-1.5 text-xs font-medium text-muted">Not yet supported by the backend.</p>
              </div>
              <div>
                <label className="label" htmlFor="set-tz">Timezone</label>
                <select id="set-tz" className="input" value={timezone} disabled
                  title="Timezone preference is not yet stored by the backend"
                  onChange={(e) => setTimezone(e.target.value)}>
                  {['Asia/Karachi (PKT)', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'Asia/Singapore']
                    .map((tz) => <option key={tz} className="bg-[#111]">{tz}</option>)}
                </select>
                <p className="mt-1.5 text-xs font-medium text-muted">Times are stored in UTC; preference saving is pending.</p>
              </div>
            </div>
            <button type="submit" className="btn-primary">Save profile</button>
          </form>
        </Section>

        <Section icon={<CreditCard size={19} />} title="Account settings"
          subtitle="Your plan and real usage from the backend.">
          <div className="rounded-2xl border border-line bg-card2 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-extrabold capitalize text-white">{user?.plan ?? 'pro'} plan</p>
                <p className="mt-0.5 text-[13px] font-medium text-secondary">
                  Up to 50 monitors · SSL monitoring · Public status page
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-black">CURRENT</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                { label: 'Monitors', value: `${monitors.length} / 50` },
                { label: 'Checks today', value: checksToday.toLocaleString() },
                { label: 'Account', value: user?.isActive ? 'Active' : 'Inactive' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-card px-2 py-3">
                  <p className="text-base font-extrabold text-white">{s.value}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-muted">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-[13px] font-medium leading-relaxed text-muted">
            Plan changes and billing are not yet implemented on the backend, so no
            payment details are collected and your plan cannot be changed here yet.
          </p>
        </Section>

        <Section icon={<Bell size={19} />} title="Notification preferences"
          subtitle="Choose exactly which events should reach you. Saved to your account.">
          {prefs === null ? (
            <p className="text-sm font-medium text-muted">Loading preferences…</p>
          ) : (
            <div className="divide-y divide-[#1c1c1c]">
              {toggles.map((t) => (
                <div key={t.key} className="flex items-center justify-between gap-5 py-4 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-bold text-white">{t.label}</p>
                    <p className="mt-0.5 text-[13px] font-medium text-muted">{t.detail}</p>
                  </div>
                  <Toggle checked={prefs[t.key]} label={t.label}
                    onChange={(v) => void togglePref(t.key, v, t.label)} />
                </div>
              ))}
            </div>
          )}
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
                Not yet supported by the backend — it is not active on your account.
              </p>
            </div>
            <span className="rounded-full border border-line bg-white/5 px-3 py-1 text-xs font-bold text-secondary">
              UNAVAILABLE
            </span>
          </div>
        </Section>
      </div>
    </div>
  );
}
