import { useEffect, useState } from 'react';
import { Calculator, KeyRound, ShieldCheck, Store, UserPlus, X } from 'lucide-react';
import type { Language, UserRole } from '../types/domain';
import { useT } from '../lib/i18n';

interface AuthModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onGoogleSignIn: (desiredRole: Exclude<UserRole, 'admin'>) => Promise<void>;
  onDemoPersona: (persona: 'artisan' | 'customer') => Promise<void>;
  onDemoLogin: (email: string, password: string) => Promise<void>;
  onDemoRegister: (data: {
    email: string;
    password: string;
    displayName: string;
    role: Exclude<UserRole, 'admin'>;
    city: string;
  }) => Promise<void>;
  onAdminClaim: (email: string, password: string, displayName: string) => Promise<void>;
  error: string | null;
  loading: boolean;
}

type ModalMode = 'login' | 'register' | 'admin-claim';

export function AuthModal({
  open,
  lang,
  onClose,
  onGoogleSignIn,
  onDemoPersona,
  onDemoLogin,
  onDemoRegister,
  onAdminClaim,
  error,
  loading,
}: AuthModalProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [mode, setMode] = useState<ModalMode>('login');
  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, 'admin'>>('artisan');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('Channapatna');
  const [adminClaimed, setAdminClaimed] = useState(true);

  useEffect(() => {
    if (!open) return;
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d: { adminClaimed?: boolean }) => setAdminClaimed(Boolean(d.adminClaimed)))
      .catch(() => setAdminClaimed(true));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await onDemoLogin(email, password);
    } else if (mode === 'register') {
      await onDemoRegister({ email, password, displayName, role: selectedRole, city });
    } else {
      await onAdminClaim(email, password, displayName || 'GombeSatya Admin');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1A16]/50 backdrop-blur-[2px] px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-6 sm:p-7 shadow-2xl my-auto animate-pop">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl text-[#1E1A16] leading-tight">
              {mode === 'register'
                ? kn
                  ? 'ಹೊಸ ಖಾತೆ ತೆರೆಯಿರಿ'
                  : 'Create Account'
                : mode === 'admin-claim'
                  ? kn
                    ? 'ಆಡಳಿತಾಧಿಕಾರಿ ಖಾತೆ ಹೊಂದಿಸಿ'
                    : 'Set Up Cooperative Admin'
                  : t('authTitle')}
            </h2>
            <p className="text-xs text-[#62574C] mt-1 leading-relaxed">
              {kn
                ? 'ಕುಶಲಕರ್ಮಿಯಾಗಿ ಅಥವಾ ಗ್ರಾಹಕರಾಗಿ ತಕ್ಷಣ ಸೈನ್ ಇನ್ ಆಗಿ.'
                : 'Open the Artisan Portal immediately with one tap, or sign in with Google.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={kn ? 'ಸೈನ್ ಇನ್ ಮುಚ್ಚಿ' : 'Close sign in dialog'}
            className="p-2 text-[#62574C] hover:text-[#1E1A16] rounded-lg hover:bg-[#F1ECE3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-Click Demo Personas — Artisan first */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            type="button"
            disabled={loading}
            onClick={() => onDemoPersona('artisan')}
            className="p-3.5 text-left rounded-xl border border-[#134739] bg-[#134739] text-[#FFFDF9] hover:bg-[#0D352A] transition-colors cursor-pointer disabled:opacity-60 space-y-1 min-h-[76px]"
          >
            <Calculator className="w-4 h-4 text-[#E5D3B3]" />
            <p className="text-xs font-bold">{kn ? 'ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್' : 'Artisan Demo'}</p>
            <p className="text-[11px] text-[#DCE7E2] truncate">{kn ? 'ಬೆಲೆ & ನನ್ನ ಗೊಂಬೆಗಳು' : 'Pricing & Studio'}</p>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onDemoPersona('customer')}
            className="p-3.5 text-left rounded-xl border border-[#E3DACB] bg-[#FAF7F2] hover:bg-[#F1ECE3] transition-colors cursor-pointer disabled:opacity-60 space-y-1 min-h-[76px]"
          >
            <Store className="w-4 h-4 text-[#62574C]" />
            <p className="text-xs font-bold text-[#1E1A16]">{kn ? 'ಗ್ರಾಹಕ ಡೆಮೊ' : 'Buyer Demo'}</p>
            <p className="text-[11px] text-[#62574C] truncate">{kn ? 'ಚೀಲ & ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Bag & Wishlist'}</p>
          </button>
        </div>

        {/* Segmented Mode Tabs */}
        <div className="flex gap-1 p-1 bg-[#F1ECE3] rounded-xl mb-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#FFFDF9] text-[#1B1612] shadow-xs' : 'text-[#5A4E42]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 inline mr-1" />
            {kn ? 'ಸೈನ್ ಇನ್' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#FFFDF9] text-[#1B1612] shadow-xs' : 'text-[#5A4E42]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 inline mr-1" />
            {kn ? 'ಹೊಸ ಖಾತೆ' : 'Create ID'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {(mode === 'register' || mode === 'admin-claim') && (
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={mode === 'admin-claim' ? (kn ? 'ಆಡಳಿತಾಧಿಕಾರಿ ಹೆಸರು' : 'Admin display name') : (kn ? 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು' : 'Your full name')}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
            />
          )}

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={kn ? 'ಇಮೇಲ್ ವಿಳಾಸ' : 'Email address'}
            className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
          />

          <input
            type="password"
            required
            minLength={mode === 'admin-claim' ? 8 : 6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === 'admin-claim'
                ? kn
                  ? 'ಪಾಸ್‌ವರ್ಡ್ (8+ ಅಕ್ಷರ)'
                  : 'Admin password (8+ chars)'
                : kn
                  ? 'ಪಾಸ್‌ವರ್ಡ್ (6+ ಅಕ್ಷರ)'
                  : 'Password (6+ chars)'
            }
            className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
          />

          {mode === 'register' && (
            <>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={kn ? 'ನಗರ (ಉದಾ: ಚನ್ನಪಟ್ಟಣ)' : 'City (e.g., Channapatna)'}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRole('artisan')}
                  className={`py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                    selectedRole === 'artisan'
                      ? 'border-[#134739] bg-[#134739]/8 text-[#134739]'
                      : 'border-[#DFD5C5] text-[#5A4E42]'
                  }`}
                >
                  {kn ? 'ಕುಶಲಕರ್ಮಿ' : 'Artisan Role'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('customer')}
                  className={`py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                    selectedRole === 'customer'
                      ? 'border-[#134739] bg-[#134739]/8 text-[#134739]'
                      : 'border-[#DFD5C5] text-[#5A4E42]'
                  }`}
                >
                  {kn ? 'ಗ್ರಾಹಕ' : 'Buyer Role'}
                </button>
              </div>
            </>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-[#A93F28]/10 text-[#A93F28] text-xs font-medium">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#134739] text-white text-sm font-semibold hover:bg-[#0D352A] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading
              ? t('loading')
              : mode === 'register'
                ? kn
                  ? 'ಖಾತೆ ತೆರೆದು ಸೈನ್ ಇನ್ ಮಾಡಿ'
                  : 'Create & Sign In'
                : mode === 'admin-claim'
                  ? kn
                    ? 'ಆಡಳಿತಾಧಿಕಾರಿ ಖಾತೆ ರಚಿಸಿ'
                    : 'Claim Local Demo Admin'
                  : kn
                    ? 'ಪಾಸ್‌ವರ್ಡ್‌ನೊಂದಿಗೆ ಸೈನ್ ಇನ್'
                    : 'Sign In with Password'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[#5A4E42]">
          <span className="h-px flex-1 bg-[#DFD5C5]" />
          <span>{kn ? 'ಅಥವಾ ಕ್ಲೌಡ್ ಸಿಂಕ್' : 'or cloud sync'}</span>
          <span className="h-px flex-1 bg-[#DFD5C5]" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => onGoogleSignIn(selectedRole)}
          className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#DFD5C5] text-[#1B1612] text-xs font-semibold hover:bg-[#F7F3EB] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {kn ? 'Google ಮೂಲಕ ಸೈನ್ ಇನ್' : 'Continue with Google (Cloud Sync)'}
        </button>

        <div className="mt-4 flex items-start justify-between gap-2 text-[11px] text-[#5A4E42]">
          <span className="flex items-start gap-1.5 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#134739] mt-0.5" />
            {t('roleNotice')}
          </span>
          {!adminClaimed && mode !== 'admin-claim' && (
            <button
              type="button"
              onClick={() => setMode('admin-claim')}
              className="text-[#134739] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {kn ? 'ಆಡಳಿತ ಸೆಟಪ್' : 'Setup Admin'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
