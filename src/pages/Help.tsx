import { useState } from 'react';
import { ChevronDown, LifeBuoy, Mail, MessageSquare, Send } from 'lucide-react';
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
    q: 'Is the data real?',
    a: 'Yes. PulseOps is connected to its backend: monitors, checks, incidents, analytics and notifications all come from real database records created by the monitoring engine.',
  },
  {
    q: 'Which monitor type should I choose?',
    a: 'Use HTTPS for websites, API for health endpoints that return JSON, Port for databases and custom services, and Keyword when you need a specific word to appear on the page.',
  },
];

export default function Help() {
  const [open, setOpen] = useState<number | null>(0);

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
            <div className="mt-5 rounded-2xl border border-line bg-card2 p-5">
              <p className="text-sm font-bold text-white">In-app support tickets are not yet available</p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-secondary">
                The backend does not have a support-ticket endpoint yet, so there is no
                form here pretending to send one. Email us instead and include your
                monitor name — that reaches a real inbox.
              </p>
              <a href="mailto:support@pulseops.io" className="btn-primary mt-4 w-full">
                <Send size={16} /> Email support@pulseops.io
              </a>
            </div>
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
