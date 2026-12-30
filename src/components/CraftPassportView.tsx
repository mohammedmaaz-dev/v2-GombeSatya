import { useRef } from 'react';
import { ArrowLeft, Download, Info, Printer, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { CraftPassport, Language } from '../types/domain';
import { STATUS_LABELS, useT } from '../lib/i18n';

interface CraftPassportViewProps {
  passport: CraftPassport;
  lang: Language;
  onBack: () => void;
}

export function CraftPassportView({ passport, lang, onBack }: CraftPassportViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const qrWrapRef = useRef<HTMLDivElement>(null);
  const qrUrl = `${window.location.origin}/?passport=${encodeURIComponent(passport.passportId)}`;
  const tierLabel = STATUS_LABELS[passport.verificationTier]?.[lang] ?? passport.verificationTier;

  const handleDownloadQr = () => {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 560;
      const padding = 48;
      const footerH = 104;
      const canvas = document.createElement('canvas');
      canvas.width = size + padding * 2;
      canvas.height = size + padding * 2 + footerH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = '#FAF4E8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#E2D4BA';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
      ctx.drawImage(img, padding, padding, size, size);

      ctx.fillStyle = '#1E1711';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(passport.passportId, canvas.width / 2, size + padding + 44);
      ctx.fillStyle = '#5D5044';
      ctx.font = '18px sans-serif';
      ctx.fillText('GombeSatya · Channapatna Craft Passport', canvas.width / 2, size + padding + 78);

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${passport.passportId}-qr.png`;
      a.click();
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8 no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#5D5044] hover:text-[#1E1711] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {kn ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#134739] text-[#FFFDF8] rounded-lg hover:bg-[#0D352A] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {kn ? 'QR ಡೌನ್‌ಲೋಡ್ (PNG)' : 'Download QR (PNG)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#E2D4BA] bg-[#FFFDF8] rounded-lg hover:bg-[#F0E6D2] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {kn ? 'ಮುದ್ರಿಸಿ' : 'Print Passport'}
          </button>
        </div>
      </div>

      <article className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 sm:px-8 py-7 border-b border-[#E2D4BA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div>
            <p className="text-xs text-[#C27E14] font-semibold mb-2">
              {t('viewPassport')} · {passport.passportId}
              {passport.isDemoData ? ` · ${t('demoNotice')}` : ''}
            </p>
            <h1 className="font-display text-3xl text-[#1E1711] leading-tight text-balance">
              {passport.productName}
            </h1>
            <p className="text-sm text-[#5D5044] mt-2">
              {passport.artisanName} · {passport.workshopName}
            </p>
          </div>
          <div
            ref={qrWrapRef}
            className="shrink-0 bg-[#FAF4E8] border border-[#E2D4BA] p-3.5 rounded-xl flex flex-col items-center"
          >
            <QRCodeSVG value={qrUrl} size={120} bgColor="#FAF4E8" fgColor="#1E1711" level="M" />
            <span className="mt-2 text-[11px] font-mono text-[#5D5044] tabular-nums">{passport.passportId}</span>
          </div>
        </div>

        <div className="px-8 py-7 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          <div>
            <p className="text-xs text-[#5D5044] mb-1">{kn ? 'ಮೂಲ ಸ್ಥಳ' : 'Origin'}</p>
            <p className="text-sm font-medium text-[#1E1711]">{passport.origin}</p>
          </div>
          <div>
            <p className="text-xs text-[#5D5044] mb-1">{kn ? 'ಪರಿಶೀಲನೆ ಸ್ಥಿತಿ' : 'Verification Tier'}</p>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#134739]">
              <ShieldCheck className="w-4 h-4" />
              {tierLabel}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5044] mb-1">{kn ? 'ವಸ್ತುಗಳು' : 'Materials'}</p>
            <p className="text-sm font-medium text-[#1E1711]">{passport.material}</p>
          </div>
          <div>
            <p className="text-xs text-[#5D5044] mb-1">{kn ? 'ಅಳತೆ' : 'Dimensions'}</p>
            <p className="text-sm font-medium text-[#1E1711]">{passport.dimensions || 'Hand-turned standard size'}</p>
          </div>
          <div className="md:col-span-2">
            <p className="text-xs text-[#5D5044] mb-1">{kn ? 'ಕರಕುಶಲ ತಂತ್ರ' : 'Craft Technique'}</p>
            <p className="text-sm text-[#1E1711] leading-relaxed">{passport.craftTechnique || 'Traditional Channapatna lathe turning & lacquering'}</p>
          </div>
        </div>

        <div className="px-8 py-5 bg-[#FAF4E8] border-t border-[#E2D4BA] flex items-start gap-3 text-xs text-[#5D5044] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 text-[#134739] mt-0.5" />
          <div>
            <p className="text-[#1E1711] font-medium mb-0.5">
              {passport.verificationNote || t('giDisclaimer')}
            </p>
            <p>
              {kn
                ? 'ಗೌಪ್ಯತೆ ರಕ್ಷಣೆ: ಈ ಸಾರ್ವಜನಿಕ ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ಕಾರ್ಯಾಗಾರದ ಖಾಸಗಿ ವೆಚ್ಚಗಳು, ಲಾಭಾಂಶ ಅಥವಾ ವೈಯಕ್ತಿಕ ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ಎಂದಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ.'
                : 'Privacy guarantee: Public Craft Passports never expose private workshop costs, margins, or confidential artisan documents.'}
            </p>
          </div>
        </div>
      </article>
    </div>
  );
}
