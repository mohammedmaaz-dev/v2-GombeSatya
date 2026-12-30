import { useEffect } from 'react';
import { Accessibility, Check, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { Language } from '../types/domain';
import type { AccessibilityPrefs, TextSize } from '../lib/accessibility';
import { DEFAULT_A11Y_PREFS, speakText, stopSpeaking } from '../lib/accessibility';
import { useT } from '../lib/i18n';

interface AccessibilityPanelProps {
  open: boolean;
  lang: Language;
  prefs: AccessibilityPrefs;
  onClose: () => void;
  onChangeLang: (lang: Language) => void;
  onChangePrefs: (next: AccessibilityPrefs) => void;
}

export function AccessibilityPanel({
  open,
  lang,
  prefs,
  onClose,
  onChangeLang,
  onChangePrefs,
}: AccessibilityPanelProps) {
  const t = useT(lang);
  const kn = lang === 'kn';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const textSizes: Array<{ key: TextSize; label: string; sample: string }> = [
    { key: 'normal', label: kn ? 'ಸಾಮಾನ್ಯ' : 'Standard', sample: 'A' },
    { key: 'large', label: kn ? 'ದೊಡ್ಡದು' : 'Large', sample: 'A+' },
    { key: 'xlarge', label: kn ? 'ಅತಿ ದೊಡ್ಡದು' : 'Extra Large', sample: 'A++' },
  ];

  const handleReadPage = () => {
    const main = document.querySelector('main');
    const excerpt = (main?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (excerpt) {
      speakText(excerpt, lang);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end sm:p-6 bg-[#1B1612]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-panel-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm bg-[#FFFDF9] border border-[#DFD5C5] rounded-t-2xl sm:rounded-2xl shadow-2xl p-6 space-y-5 animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DFD5C5]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[#134739]/10 text-[#134739] flex items-center justify-center">
              <Accessibility className="w-5 h-5" />
            </span>
            <div>
              <h2 id="a11y-panel-title" className="font-display text-lg text-[#1B1612]">
                {t('accessibility')}
              </h2>
              <p className="text-xs text-[#5A4E42]">
                {kn ? 'ಭಾಷೆ, ಗಾತ್ರ ಮತ್ತು ಓದುವಿಕೆ' : 'Language, text size & comfort'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={kn ? 'ಮುಚ್ಚಿ' : 'Close accessibility settings'}
            className="p-2 rounded-lg text-[#5A4E42] hover:text-[#1B1612] hover:bg-[#EEE7D9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Selection */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#1B1612]">{t('language')}</p>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['en', 'English'],
              ['kn', 'ಕನ್ನಡ (Kannada)'],
            ] as const).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                aria-pressed={lang === code}
                className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  lang === code
                    ? 'bg-[#134739] text-white border-[#134739]'
                    : 'bg-white text-[#1B1612] border-[#DFD5C5] hover:bg-[#EEE7D9]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Text Size */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#1B1612]">{t('textSize')}</p>
          <div className="grid grid-cols-3 gap-2">
            {textSizes.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangePrefs({ ...prefs, textSize: item.key })}
                aria-pressed={prefs.textSize === item.key}
                className={`py-2 px-2 rounded-lg border text-center transition-colors cursor-pointer ${
                  prefs.textSize === item.key
                    ? 'bg-[#134739] text-white border-[#134739]'
                    : 'bg-white text-[#1B1612] border-[#DFD5C5] hover:bg-[#EEE7D9]'
                }`}
              >
                <span className="block font-display text-sm font-semibold">{item.sample}</span>
                <span className="block text-[11px] mt-0.5">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Comfort Toggles */}
        <div className="space-y-2">
          {([
            ['highContrast', t('highContrast'), kn ? 'ಹೆಚ್ಚು ಸ್ಪಷ್ಟ ಬಣ್ಣಗಳು ಮತ್ತು ಗಡಿಗಳು' : 'Stronger ink contrast & crisp borders'],
            ['relaxedReading', t('relaxedReading'), kn ? 'ಹೆಚ್ಚುವರಿ ಅಕ್ಷರ ಅಂತರ ಮತ್ತು ಸಾಲಿನ ಎತ್ತರ' : 'Wider letter spacing & line height'],
            ['reducedMotion', t('reducedMotion'), kn ? 'ಚಲನೆಯ ಪರಿಣಾಮಗಳನ್ನು ನಿಲ್ಲಿಸಿ' : 'Minimize animations & transitions'],
          ] as const).map(([key, title, desc]) => {
            const active = prefs[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangePrefs({ ...prefs, [key]: !active })}
                aria-pressed={active}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#134739]/8 border-[#134739] text-[#1B1612]'
                    : 'bg-white border-[#DFD5C5] hover:bg-[#EEE7D9]/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1B1612]">{title}</p>
                  <p className="text-[11px] text-[#5A4E42] leading-snug">{desc}</p>
                </div>
                <span
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#134739] border-[#134739] text-white' : 'border-[#CFC3AF] bg-white'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Read Aloud controls */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#DFD5C5]">
          <button
            type="button"
            onClick={handleReadPage}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#EEE7D9] text-[#1B1612] text-xs font-semibold hover:bg-[#E1D7C4] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            {t('readAloud')}
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-white border border-[#DFD5C5] text-[#1B1612] text-xs font-semibold hover:bg-[#EEE7D9] cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" />
            {t('stopAudio')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChangePrefs(DEFAULT_A11Y_PREFS)}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#5A4E42] hover:text-[#1B1612] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {kn ? 'ಡೀಫಾಲ್ಟ್‌ಗೆ ಮರುಹೊಂದಿಸಿ' : 'Reset accessibility settings'}
        </button>
      </div>
    </div>
  );
}
