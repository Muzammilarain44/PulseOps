import { useState, type FormEvent } from 'react';
import { ChevronDown, LifeBuoy, Mail, MessageSquare, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader } from '../components/ui';

const FAQS = [
  {
    q: 'How does PulseOps check if my website is online?',
    a: 'PulseOps sends a request to your URL from the region you selected, on the interval you chose (30 seconds to 30 minutes). If the response is successful, the monitor stays online. Two failed checks in a row open an incident and send you an alert.',
  },
  {
    q: 'What is the difference between Offline and Degraded?',
    a: 'Offline means the check failed completely — for example an HTTP 502 error or a timeout. Degraded means the service responded, but slower than your threshold (500 ms by default), so users may feel it even though the site is technically up.',
  },
  {
    q: 'How does SSL certificate monitoring work?',
    a: 'For HTTPS monitors, PulseOps reads the TLS certificate on every check and counts the days until it expires. You get warnings 14, 7 and 3 days before expiry so a forgotten renewal never takes your site down.',
  },
  {
    q: 'What do visitors see on my public status page?',
    a: 'They see the overall status, each service with its current state, a 90-day uptime history bar, recent incidents, and an email subscribe box. It updates automatically from your monitors — you never edit it by hand.',
  },
  {
    q: 'Is the data in this demo real?',
    a: 'No. This is the frontend phase of PulseOps, so every number you see is realistic mock data stored in the browser. When the backend is connected, the same screens will show live checks from real servers.',
  },
  {
    q: 'Which monitor type should I choose?',
    a: 'Use HTTPS for websites, API for health endpoints that return JSON, Ping for servers without a website, Port for databases and custom services, and Keyword when you need a specific word to appear on the page.',
  },
];

export default function Help() {
  const { toast } = useApp();
  const [open, setOpen] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return toast('Add a subject', 'A short subject helps support reply faster.');
    if (message.trim().length < 10) return toast('Message too short', 'Describe the problem in a sentence or two.');
    setSent(true);
    toast('Support request sent', 'We usually reply within one business day (demo).');
  };

  return (
    <div>
      <PageHeader
        title="Help & Support"
        subtitle="Answers to common questions, and a direct line to the PulseOps team."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <section className="card animate-fadeUp p-6 sm:p-7 xl:col-span-3">
          <div className="flex items-center gap-3">
            <LifeBuoy size={20} className="text-white" />
            <h2 className="text-base font-bold text-white">Frequently asked questions</h2>
          </div>
          <div className="mt-5 divide-y divide-[#1c1c1c]">
            {FAQS.map((faq, i) => (
              <div key={faq.q}>
                <button
                  className="flex w-full items-center justify-between gap-4 py-4 text-left"
                  onClick={() => setOpen(open === i ? null : i)}
                  aria-expanded={open === i}
                >
                  <span className="text-[15px] font-bold text-white">{faq.q}</span>
                  <ChevronDown size={18} className={`shrink-0 text-secondary transition-transform ${open === i ? 'rotate-180' : ''}`} />
                </button>
                {open === i && (
                  <p className="animate-fadeUp pb-5 pr-8 text-sm font-medium leading-relaxed text-secondary">
                    {faq.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-4 xl:col-span-2">
          <section className="card animate-fadeUp p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <MessageSquare size={20} className="text-white" />
              <h2 className="text-base font-bold text-white">Contact support</h2>
            </div>
            {sent ? (
              <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5">
                <p className="text-sm font-bold text-emerald-200">Request received</p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-secondary">
                  “{subject}” — our team will reply to your account email.
                </p>
                <button
                  className="btn-ghost mt-4 !py-2 text-[13px]"
                  onClick={() => { setSent(false); setSubject(''); setMessage(''); }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="help-subject">Subject</label>
                  <input id="help-subject" className="input" placeholder="e.g. Monitor shows offline but site works"
                    value={subject} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="help-message">Message</label>
                  <textarea id="help-message" className="input min-h-[130px] resize-y"
                    placeholder="Tell us what happened, which monitor is affected, and when it started…"
                    value={message} onChange={(e) => setMessage(e.target.value)} />
                </div>
                <button type="submit" className="btn-primary w-full">
                  <Send size={16} /> Send to support
                </button>
              </form>
            )}
          </section>

          <section className="card card-hover animate-fadeUp p-6">
            <div className="flex items-center gap-3">
              <Mail size={19} className="text-white" />
              <h2 className="text-base font-bold text-white">Prefer email?</h2>
            </div>
            <p className="mt-2.5 text-sm font-medium leading-relaxed text-secondary">
              Write to <span className="font-bold text-white">support@pulseops.io</span> and
              include your monitor name. Typical first reply: under 4 hours on business days.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
