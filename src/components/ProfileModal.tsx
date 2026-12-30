import { useEffect, useState } from 'react';
import { Accessibility, Check, LogOut, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { Language, UserProfile } from '../types/domain';
import { ROLE_LABELS, useT } from '../lib/i18n';

interface ProfileModalProps {
  open: boolean;
  lang: Language;
  user: UserProfile | null;
  wishlistCount: number;
  orderCount: number;
  onClose: () => void;
  onSaveProfile: (data: { displayName: string; city: string; language: Language }) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAccessibility?: () => void;
  onNavigate: (view: 'welcome' | 'workspace' | 'pricing' | 'gombesaathi' | 'admin') => void;
}

export function ProfileModal({
  open,
  lang,
  user,
  wishlistCount,
  orderCount,
  onClose,
  onSaveProfile,
  onSignOut,
  onOpenAccessibility,
  onNavigate,
}: ProfileModalProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [city, setCity] = useState(user?.city || 'Channapatna');
  const [prefLang, setPrefLang] = useState<Language>(user?.language || lang);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user && open) {
      setDisplayName(user.displayName);
      setCity(user.city || 'Channapatna');
      setPrefLang(lang);
      setSaved(false);
      setError(null);
    }
  }, [user, open, lang]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !user) return null;

  const initials = user.displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleAccent =
    user.role === 'admin'
      ? 'bg-[#A93F28] text-white'
      : user.role === 'artisan'
        ? 'bg-[#134739] text-white'
        : 'bg-[#B57612] text-white';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await onSaveProfile({ displayName: displayName.trim(), city: city.trim(), language: prefLang });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1612]/50 backdrop-blur-[2px] px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-hidden shadow-2xl animate-pop">
        {/* Elevated Profile Header Band */}
        <div className="bg-[#134739] text-white px-6 py-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-13 h-13 rounded-2xl font-display text-xl font-bold flex items-center justify-center shrink-0 border border-white/20 ${roleAccent}`}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h2 id="profile-modal-title" className="font-display text-xl leading-tight truncate">
                {user.displayName}
              </h2>
              <p className="text-xs text-[#E5D3B3] truncate mt-0.5">{user.email}</p>
              <p className="text-[11px] text-white/80 inline-flex items-center gap-1 mt-1">
                {user.role === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <Sparkles className="w-3 h-3 text-[#E5D3B3]" />}
                {ROLE_LABELS[user.role]?.[lang] ?? user.role} ·{' '}
                {user.authMode === 'demo' ? (kn ? 'ಡೆಮೊ ಖಾತೆ' : 'Demo Account') : (kn ? 'Google ಖಾತೆ' : 'Google Account')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={kn ? 'ಪ್ರೊಫೈಲ್ ಮುಚ್ಚಿ' : 'Close profile dialog'}
            className="p-2 text-white/80 hover:text-white rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3 bg-[#F7F3EB] border border-[#DFD5C5] rounded-xl">
              <p className="font-mono text-xl font-bold tabular-nums text-[#1B1612]">{orderCount}</p>
              <p className="text-[11px] text-[#5A4E42]">{kn ? 'ಆರ್ಡರ್‌ಗಳು' : 'Simulated Orders'}</p>
            </div>
            <div className="p-3 bg-[#F7F3EB] border border-[#DFD5C5] rounded-xl">
              <p className="font-mono text-xl font-bold tabular-nums text-[#1B1612]">{wishlistCount}</p>
              <p className="text-[11px] text-[#5A4E42]">{kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Saved Favourites'}</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#1B1612] mb-1">{t('displayName')}</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1B1612] mb-1">{t('city')}</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1B1612] mb-1">{t('language')}</label>
                <select
                  value={prefLang}
                  onChange={(e) => setPrefLang(e.target.value as Language)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                </select>
              </div>
            </div>

            {error && <p className="text-xs text-[#A93F28] font-medium">{error}</p>}
            {saved && (
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#134739]">
                <Check className="w-3.5 h-3.5" />
                {t('profileSaved')}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 text-sm font-semibold bg-[#134739] text-white rounded-xl hover:bg-[#0D352A] disabled:opacity-60 cursor-pointer"
            >
              {saving ? t('loading') : t('saveProfile')}
            </button>
          </form>

          {onOpenAccessibility && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccessibility();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#EEE7D9] hover:bg-[#DFD5C5] text-[#1B1612] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Accessibility className="w-4 h-4 text-[#134739]" />
              {kn ? 'ಸುಲಭ ಲಭ್ಯತೆ ಮತ್ತು ಅಕ್ಷರ ಗಾತ್ರ ಸೆಟ್ಟಿಂಗ್‌ಗಳು' : 'Accessibility, Text Size & Audio Settings'}
            </button>
          )}

          <div className="pt-4 border-t border-[#DFD5C5] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('welcome');
                }}
                className="text-[#5A4E42] hover:text-[#1B1612] cursor-pointer"
              >
                {t('welcome')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate(user.role === 'admin' ? 'admin' : 'workspace');
                }}
                className="font-semibold text-[#134739] hover:underline cursor-pointer"
              >
                {user.role === 'customer'
                  ? t('navMyAccount')
                  : user.role === 'admin'
                    ? t('navAdminConsole')
                    : t('navStudio')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('pricing');
                }}
                className="text-[#5A4E42] hover:text-[#1B1612] cursor-pointer"
              >
                {t('navPricingLab')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                void onSignOut();
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-[#A93F28] hover:underline cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('navSignOut')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
