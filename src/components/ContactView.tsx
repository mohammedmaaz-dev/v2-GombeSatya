import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageSquare, Phone, Send, ShieldCheck } from 'lucide-react';
import type { ContactInquiry, Language } from '../types/domain';
import { GombeBrandMark } from './GombeBrandMark';

interface ContactViewProps {
  lang: Language;
  onInquirySent?: (inquiry: ContactInquiry) => void;
}

export function ContactView({ lang, onInquirySent }: ContactViewProps) {
  const kn = lang === 'kn';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactInquiry['topic']>('bulk_order');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentId(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/demo/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, topic, message }),
      });
      const body = (await res.json()) as { inquiry?: ContactInquiry; error?: string };
      if (!res.ok || !body.inquiry) {
        throw new Error(body.error || 'Could not send message.');
      }
      setSentId(body.inquiry.id);
      onInquirySent?.(body.inquiry);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10 pb-16">
      <section className="catalog-sunlit-bg border-b border-[#E2D4BA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-3 animate-fade-up">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B33B22]">
            {kn ? 'ಸಂಪರ್ಕ ಮತ್ತು ಸಹಾಯ' : 'Contact & Cooperative Help'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[#1E1711] tracking-tight">
            {kn ? 'ಚನ್ನಪಟ್ಟಣ ಕುಶಲಕರ್ಮಿಗಳೊಂದಿಗೆ ಮಾತನಾಡಿ' : 'Connect with Channapatna Crafts'}
          </h1>
          <p className="text-sm sm:text-base text-[#5D5044] max-w-2xl leading-relaxed">
            {kn
              ? 'ಬಲ್ಕ್/ಉಡುಗೊರೆ ಆರ್ಡರ್‌ಗಳು, ಹೊಸ ಕುಶಲಕರ್ಮಿ ನೋಂದಣಿ, GI ಪ್ರಮಾಣಪತ್ರ ಸಹಾಯ ಅಥವಾ ನ್ಯಾಯಯುತ ಬೆಲೆ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ನಮಗೆ ಸಂದೇಶ ಕಳುಹಿಸಿ.'
              : 'Reach out for bulk or corporate gifting orders, artisan workshop onboarding, GI documentation support, or fair-pricing clinics.'}
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 shadow-sm animate-fade-up">
          {sentId && (
            <div className="mb-6 p-4 rounded-2xl bg-[#134739]/10 border border-[#134739]/25 text-[#134739] flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold">
                  {kn ? 'ನಿಮ್ಮ ಸಂದೇಶ ತಲುಪಿದೆ!' : 'Message received by our Admin inbox!'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {kn ? `ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: ${sentId}` : `Reference ID: ${sentId} — demo cooperative admins can view it under Admin Console → Orders & Inbox.`}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1E1711]">
                  {kn ? 'ನಿಮ್ಮ ಹೆಸರು' : 'Your Name'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={kn ? 'ಉದಾ: ರಮೇಶ್ ಕುಮಾರ್' : 'e.g. Ramesh Kumar'}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1E1711]">
                  {kn ? 'ಇಮೇಲ್ ವಿಳಾಸ' : 'Email Address'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-white border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1E1711]">
                {kn ? 'ವಿಷಯ' : 'How can we help?'}
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as ContactInquiry['topic'])}
                className="w-full px-4 py-2.5 text-sm bg-white border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
              >
                <option value="bulk_order">{kn ? 'ಬಲ್ಕ್ / ಉಡುಗೊರೆ ಆರ್ಡರ್‌ಗಳು' : 'Bulk / Gifting Orders'}</option>
                <option value="artisan_onboarding">{kn ? 'ಕುಶಲಕರ್ಮಿ ಕಾರ್ಯಾಗಾರ ನೋಂದಣಿ' : 'Artisan Workshop Onboarding'}</option>
                <option value="gi_help">{kn ? 'GI ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ದೃಢೀಕರಣ ಸಹಾಯ' : 'GI Documentation & Passport Help'}</option>
                <option value="general">{kn ? 'ಸಾಮಾನ್ಯ ವಿಚಾರಣೆ' : 'General Inquiry'}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1E1711]">
                {kn ? 'ಸಂದೇಶ' : 'Message'}
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  kn
                    ? 'ನಿಮ್ಮ ಅವಶ್ಯಕತೆ, ಪ್ರಮಾಣ ಅಥವಾ ಪ್ರಶ್ನೆಗಳನ್ನು ಬರೆಯಿರಿ...'
                    : 'Share toy quantities, workshop details, or questions...'
                }
                className="w-full px-4 py-2.5 text-sm bg-white border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-[#B33B22] bg-[#B33B22]/10 border border-[#B33B22]/25 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="lacquer-sheen inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#B33B22] hover:bg-[#96301A] text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? (kn ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : 'Sending...') : kn ? 'ಸಂದೇಶ ಕಳುಹಿಸಿ' : 'Send Inquiry'}
            </button>
          </form>
        </div>

        {/* Info Sidebar */}
        <div className="lg:col-span-5 space-y-5 animate-fade-up-delay-1">
          <div className="bg-[#134739] text-white rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <GombeBrandMark className="w-11 h-11" />
              <div>
                <p className="font-display text-xl leading-none">GombeSatya Desk</p>
                <p className="text-xs text-[#E7D4AF] mt-1">
                  {kn ? 'ಚನ್ನಪಟ್ಟಣ ಕುಶಲಕರ್ಮಿ ಸಹಕಾರಿ ಕೇಂದ್ರ' : 'Channapatna Artisan Facilitation Desk'}
                </p>
              </div>
            </div>

            <div className="space-y-3.5 text-sm text-[#F4ECDC] pt-2 border-t border-white/15">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#E6B85C] shrink-0 mt-0.5" />
                <span>
                  {kn
                    ? 'ಬೊಂಬೆ ನಗರಿ, ಚನ್ನಪಟ್ಟಣ, ರಾಮನಗರ ಜಿಲ್ಲೆ, ಕರ್ನಾಟಕ – 562160'
                    : 'Toy Town Craft Cluster, Channapatna, Ramanagara District, Karnataka – 562160'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#E6B85C] shrink-0" />
                <span>helpdesk@gombesatya.example</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#E6B85C] shrink-0" />
                <span className="font-mono">+91 80 0000 1850 ({kn ? 'ಡೆಮೊ' : 'Demo Desk'})</span>
              </div>
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4 h-4 text-[#E6B85C] shrink-0" />
                <span>{kn ? 'ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಬೆಂಬಲ' : 'English & Kannada support available'}</span>
              </div>
            </div>
          </div>

          <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#134739] shrink-0 mt-0.5" />
            <p className="text-xs text-[#5D5044] leading-relaxed">
              {kn
                ? 'ಸಲ್ಲಿಸಿದ ಎಲ್ಲಾ ವಿಚಾರಣೆಗಳನ್ನು ಆಡಳಿತಾಧಿಕಾರಿಗಳು "Orders & Inbox" ವಿಭಾಗದಲ್ಲಿ ನೋಡಬಹುದು. ಇದು ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಸ್ಥಳೀಯವಾಗಿ ಸಂಗ್ರಹಿಸಲ್ಪಡುತ್ತದೆ.'
                : 'Inquiries submitted here are stored for demo review inside the Admin Console Inbox without sharing your email publicly.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
