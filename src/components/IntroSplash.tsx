import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Language } from '../types/domain';
import { GombeBrandMark } from './GombeBrandMark';

interface IntroSplashProps {
  lang: Language;
  onFinish: () => void;
}

export function IntroSplash({ lang, onFinish }: IntroSplashProps) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      setVisible(false);
      onFinish();
    }, 420);
  };

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(dismiss, 2200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  const kn = lang === 'kn';

  return (
    <div
      role="status"
      aria-label={kn ? 'ಗೊಂಬೆಸತ್ಯಕ್ಕೆ ಸ್ವಾಗತ' : 'Welcome to GombeSatya'}
      onClick={dismiss}
      className={`fixed inset-0 z-[70] flex items-center justify-center overflow-hidden hero-sunlit-bg px-6 cursor-pointer transition-all duration-500 ${
        exiting ? 'opacity-0 -translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      {/* Decorative rotating Channapatna lathe rings */}
      <svg
        viewBox="0 0 400 400"
        className="pointer-events-none absolute w-[min(520px,130vw)] h-[min(520px,130vw)] opacity-25 lathe-ring-spin"
        aria-hidden="true"
      >
        <circle cx="200" cy="200" r="185" fill="none" stroke="#C27E14" strokeWidth="1.2" strokeDasharray="8 10" />
        <circle cx="200" cy="200" r="150" fill="none" stroke="#B33B22" strokeWidth="1" />
        <circle cx="200" cy="200" r="115" fill="none" stroke="#134739" strokeWidth="1.2" strokeDasharray="4 8" />
      </svg>

      <div className="relative flex flex-col items-center text-center space-y-4 max-w-md animate-fade-up">
        <div className="p-3 rounded-full bg-[#FFFDF8] border border-[#E2D4BA] shadow-lg">
          <GombeBrandMark className="w-16 h-16 sm:w-20 sm:h-20 animate-spin-slow" />
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B33B22]">
            Channapatna · 12.6518° N, 77.2089° E
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#1E1711] tracking-tight">
            {kn ? 'ಗೊಂಬೆಸತ್ಯ' : 'GombeSatya'}
          </h1>
          <p className="text-sm text-[#5D5044] leading-relaxed">
            {kn
              ? 'ನಮ್ಮ ಚನ್ನಪಟ್ಟಣ ಕುಶಲಕರ್ಮಿಗಳ ಡಿಜಿಟಲ್ ವೇದಿಕೆ'
              : 'Hand-turned toys, fair artisan pricing & digital heritage.'}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          className="lacquer-sheen mt-2 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#B33B22] text-white text-xs font-semibold hover:bg-[#96301B] transition-colors shadow-md cursor-pointer"
        >
          <span>{kn ? 'ಪ್ರವೇಶಿಸಿ' : 'Enter GombeSatya'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <div className="w-28 h-1 rounded-full bg-[#E2D4BA]/70 overflow-hidden mt-1">
          <div className="h-full w-2/3 rounded-full bg-[#134739]/80 animate-pulse" />
        </div>

        <p className="text-[11px] tracking-[0.14em] uppercase text-[#7A6B5C]/80 pt-1">
          {kn ? 'ನಿರ್ಮಾಣ: ಟೀಮ್ ಸ್ಟ್ಯಾಟಿಕ್' : 'Built by Team Static'}
        </p>
      </div>
    </div>
  );
}
