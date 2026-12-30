import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { CertificationRecord, Language, UserProfile } from '../types/domain';
import { STATUS_LABELS, useT } from '../lib/i18n';

interface CertificationsHubViewProps {
  lang: Language;
  user: UserProfile | null;
  artisanId: string | null;
  certifications: CertificationRecord[];
  onSubmitCertification: (doc: {
    docType: string;
    title: string;
    issuer: string;
    referenceCode: string;
    expiryDate: string;
    notes: string;
  }) => Promise<void>;
  onOpenAuth: () => void;
}

export function CertificationsHubView({
  lang,
  user,
  artisanId,
  certifications,
  onSubmitCertification,
  onOpenAuth,
}: CertificationsHubViewProps) {
  const t = useT(lang);
  const [docType, setDocType] = useState('Workshop Registration');
  const [title, setTitle] = useState('');
  const [issuer, setIssuer] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!title.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      await onSubmitCertification({
        docType,
        title: title.trim(),
        issuer: issuer.trim(),
        referenceCode: referenceCode.trim(),
        expiryDate: expiryDate.trim(),
        notes: notes.trim(),
      });
      setTitle('');
      setReferenceCode('');
      setNotes('');
      setMsg(lang === 'kn' ? 'ದಾಖಲೆ ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ.' : 'Submitted for platform verification review.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to submit certification.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#DFD5C5] pb-6 space-y-3">
        <h1 className="font-display text-3xl text-[#1B1612]">{t('workspaceCerts')}</h1>
        <div className="flex items-start gap-2.5 text-xs text-[#5A4E42] bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-4 max-w-3xl leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#134739] shrink-0 mt-0.5" />
          <span>{t('giDisclaimer')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl text-[#1B1612]">
            {lang === 'kn' ? 'ದಾಖಲೆ ಸಲ್ಲಿಸಿ' : 'Submit Verification Record'}
          </h2>
          {!artisanId && user && (
            <p className="text-xs text-[#87560A]">
              {lang === 'kn'
                ? 'ಮೊದಲು ಕಾರ್ಯಾಗಾರ ವಿಭಾಗದಲ್ಲಿ ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ.'
                : 'Create your artisan workshop profile in the Workshop tab first to link documents to your storefront.'}
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-3">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            >
              <option value="Workshop Registration">Workshop Registration</option>
              <option value="Artisan Identity Card (Pehchan)">Artisan Identity Card (Pehchan)</option>
              <option value="GI Authorised User Claim">GI Authorised User Claim (Requires Authority Proof)</option>
              <option value="Natural Lacquer Compliance">Natural Lacquer / Safety Declaration</option>
            </select>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'kn' ? 'ದಾಖಲೆಯ ಶೀರ್ಷಿಕೆ' : 'Document title'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <input
              type="text"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder={lang === 'kn' ? 'ನೀಡಿದ ಸಂಸ್ಥೆ' : 'Issuing body / authority'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <input
              type="text"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder={lang === 'kn' ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'Reference number'}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFD5C5] rounded-xl"
            />
            <div>
              <label className="block text-xs text-[#5A4E42] mb-1">
                {lang === 'kn' ? 'ನವೀಕರಣ / ಅವಧಿ ದಿನಾಂಕ (ಐಚ್ಛಿಕ)' : 'Renewal / Expiry Date (optional)'}
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'kn' ? 'ಮೂಲದ ವಿವರಗಳು' : 'Origin details or supporting context'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <button
              type="submit"
              disabled={saving || (Boolean(user) && !artisanId)}
              className="w-full py-2.5 text-xs font-semibold bg-[#134739] text-white rounded-xl hover:bg-[#0D352A] disabled:opacity-60 cursor-pointer"
            >
              {user ? (saving ? t('loading') : lang === 'kn' ? 'ದಾಖಲೆ ಸಲ್ಲಿಸಿ' : 'Submit Record') : t('navSignIn')}
            </button>
            {msg && <p className="text-xs text-[#134739] font-medium">{msg}</p>}
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl text-[#1E1B18]">
            {lang === 'kn' ? 'ಸಲ್ಲಿಸಿದ ದಾಖಲೆಗಳು' : 'Your Documentation History'}
          </h2>
          {certifications.length === 0 ? (
            <div className="bg-white border border-[#E4E0D8] rounded-xl p-8 text-sm text-[#635B53]">
              No verification records submitted yet. Submitted documents never receive automatic GI certification; each tier is transparently distinguished.
            </div>
          ) : (
            <div className="divide-y divide-[#E4E0D8] bg-white border border-[#E4E0D8] rounded-xl">
              {certifications.map((cert) => (
                <div key={cert.id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1E1B18]">{cert.title}</h3>
                    <span className="text-xs font-medium text-[#1B4D3E]">
                      {STATUS_LABELS[cert.status]?.[lang] ?? cert.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#635B53]">
                    {cert.docType} · {STATUS_LABELS[cert.claimTier]?.[lang] ?? cert.claimTier}
                    {cert.expiryDate ? ` · Expires ${cert.expiryDate}` : ''}
                  </p>
                  {cert.notes && <p className="text-xs text-[#635B53] pt-1">{cert.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
