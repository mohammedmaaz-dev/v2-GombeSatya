import type { Language } from '../types/domain';
import { GombeBrandMark } from './GombeBrandMark';

interface AuthTransitionOverlayProps {
  mode: 'login' | 'logout' | null;
  lang: Language;
  message?: string;
}

export function AuthTransitionOverlay({ mode, lang, message }: AuthTransitionOverlayProps) {
  if (!mode) return null;
  const kn = lang === 'kn';
  const isLogin = mode === 'login';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#FAF4E8]/92 backdrop-blur-md animate-fade-up"
    >
      <div className="flex flex-col items-center text-center space-y-4 px-8 py-9 rounded-3xl bg-[#FFFDF8] border border-[#E2D4BA] shadow-2xl max-w-xs animate-pop">
        <div className="relative flex items-center justify-center">
          <span
            className={`absolute w-20 h-20 rounded-full border-2 border-dashed ${
              isLogin ? 'border-[#134739]/40 lathe-ring-spin' : 'border-[#B33B22]/40 lathe-ring-reverse'
            }`}
          />
          <GombeBrandMark className="w-12 h-12 relative z-10" />
        </div>
        <div className="space-y-1">
          <p className={`text-xs font-bold uppercase tracking-[0.16em] ${isLogin ? 'text-[#134739]' : 'text-[#B33B22]'}`}>
            {isLogin ? (kn ? 'ಸ್ವಾಗತ' : 'Signing In') : kn ? 'ವಿದಾಯ' : 'Signing Out'}
          </p>
          <p className="font-display text-lg font-semibold text-[#1E1711]">
            {message ||
              (isLogin
                ? kn
                  ? 'ನಿಮ್ಮ ಪೋರ್ಟಲ್ ತೆರೆಯುತ್ತಿದೆ...'
                  : 'Opening your workspace...'
                : kn
                  ? 'ಸುರಕ್ಷಿತವಾಗಿ ಸೈನ್ ಔಟ್ ಆಗುತ್ತಿದೆ...'
                  : 'Signing out safely...')}
          </p>
        </div>
        <div className="w-28 h-1 rounded-full bg-[#F0E6D2] overflow-hidden">
          <div className={`h-full w-2/3 rounded-full animate-pulse ${isLogin ? 'bg-[#134739]' : 'bg-[#B33B22]'}`} />
        </div>
      </div>
    </div>
  );
}
