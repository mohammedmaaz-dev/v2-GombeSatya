import type { Language } from '../types/domain';

export type TextSize = 'normal' | 'large' | 'xlarge';

export interface AccessibilityPrefs {
  textSize: TextSize;
  highContrast: boolean;
  reducedMotion: boolean;
  relaxedReading: boolean;
}

export const DEFAULT_A11Y_PREFS: AccessibilityPrefs = {
  textSize: 'normal',
  highContrast: false,
  reducedMotion: false,
  relaxedReading: false,
};

const STORAGE_KEY = 'gombesatya_a11y_prefs_v3';

export function loadAccessibilityPrefs(): AccessibilityPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y_PREFS;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return {
      textSize:
        parsed.textSize === 'large' || parsed.textSize === 'xlarge' ? parsed.textSize : 'normal',
      highContrast: Boolean(parsed.highContrast),
      reducedMotion: Boolean(parsed.reducedMotion),
      relaxedReading: Boolean(parsed.relaxedReading),
    };
  } catch {
    return DEFAULT_A11Y_PREFS;
  }
}

export function saveAccessibilityPrefs(prefs: AccessibilityPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function applyAccessibilityPrefs(prefs: AccessibilityPrefs, lang: Language): void {
  const root = document.documentElement;
  root.lang = lang;
  root.setAttribute('data-text-size', prefs.textSize);
  if (prefs.highContrast) {
    root.setAttribute('data-contrast', 'high');
  } else {
    root.removeAttribute('data-contrast');
  }
  if (prefs.reducedMotion) {
    root.setAttribute('data-motion', 'reduced');
  } else {
    root.removeAttribute('data-motion');
  }
  if (prefs.relaxedReading) {
    root.setAttribute('data-reading', 'relaxed');
  } else {
    root.removeAttribute('data-reading');
  }
}

export function speakText(text: string, lang: Language, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    utterance.rate = lang === 'kn' ? 0.92 : 0.98;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
