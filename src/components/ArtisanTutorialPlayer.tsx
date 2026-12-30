import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppView, Language } from '../types/domain';
import { IMAGES } from '../data/seedCatalog';
import { speakText, stopSpeaking } from '../lib/accessibility';
import { SafeImage } from './SafeImage';
import type { WorkspaceSubTab } from './ArtisanStudioBar';

interface TutorialStep {
  id: string;
  durationSec: number;
  image: string;
  stepTagEn: string;
  stepTagKn: string;
  titleEn: string;
  titleKn: string;
  captionEn: string;
  captionKn: string;
  narrationEn: string;
  narrationKn: string;
  ctaEn: string;
  ctaKn: string;
  target: { view: AppView; subTab?: WorkspaceSubTab };
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    durationSec: 12,
    image: IMAGES.heroWorkshop,
    stepTagEn: 'Chapter 1 · Welcome',
    stepTagKn: 'ಅಧ್ಯಾಯ 1 · ಸ್ವಾಗತ',
    titleEn: 'Your Workshop, Direct to Buyers',
    titleKn: 'ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರ, ನೇರವಾಗಿ ಗ್ರಾಹಕರಿಗೆ',
    captionEn: 'Manage your toys, prices, orders, and craft story from one simple portal — with zero middlemen.',
    captionKn: 'ನಿಮ್ಮ ಗೊಂಬೆಗಳು, ಬೆಲೆ, ಆರ್ಡರ್‌ಗಳು ಮತ್ತು ಕಲೆಯ ಕಥೆಯನ್ನು ಒಂದೇ ಸರಳ ಪೋರ್ಟಲ್‌ನಿಂದ ನಿರ್ವಹಿಸಿ.',
    narrationEn: 'Welcome to your GombeSatya Artisan Portal. Manage your toys, fair prices, orders, and craft story from one place, connecting directly to buyers without middlemen.',
    narrationKn: 'ಗೊಂಬೆಸತ್ಯ ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್‌ಗೆ ಸ್ವಾಗತ. ಮಧ್ಯವರ್ತಿಗಳಿಲ್ಲದೆ ನಿಮ್ಮ ಗೊಂಬೆಗಳು, ನ್ಯಾಯಯುತ ಬೆಲೆ ಮತ್ತು ಆರ್ಡರ್‌ಗಳನ್ನು ಒಂದೇ ಕಡೆ ನಿರ್ವಹಿಸಿ.',
    ctaEn: 'Go to Overview',
    ctaKn: 'ಸಾರಾಂಶಕ್ಕೆ ಹೋಗಿ',
    target: { view: 'workspace', subTab: 'dashboard' },
  },
  {
    id: 'profile',
    durationSec: 13,
    image: IMAGES.masterPortrait,
    stepTagEn: 'Chapter 2 · Profile',
    stepTagKn: 'ಅಧ್ಯಾಯ 2 · ಪ್ರೊಫೈಲ್',
    titleEn: 'Save Your Workshop Profile First',
    titleKn: 'ಮೊದಲು ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ',
    captionEn: 'Add your name, workshop photo, town, and craft story once. Every QR Craft Passport shows this to build buyer trust.',
    captionKn: 'ನಿಮ್ಮ ಹೆಸರು, ಫೋಟೋ, ಊರು ಮತ್ತು ಕಲೆಯ ಕಥೆಯನ್ನು ಒಮ್ಮೆ ಉಳಿಸಿ. ಪ್ರತಿ QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ಇದು ಕಾಣಿಸುತ್ತದೆ.',
    narrationEn: 'First, save your workshop profile with a clear photo. Buyers see this story on every Q R Craft Passport you create, which builds trust in your genuine craft.',
    narrationKn: 'ಮೊದಲು ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಫೋಟೋ ಉಳಿಸಿ. ಇದು ನಿಮ್ಮ ಪ್ರತಿ ಕ್ಯೂಆರ್ ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ ಮತ್ತು ಗ್ರಾಹಕರ ವಿಶ್ವಾಸವನ್ನು ಹೆಚ್ಚಿಸುತ್ತದೆ.',
    ctaEn: 'Set Up Profile',
    ctaKn: 'ಪ್ರೊಫೈಲ್ ಸಿದ್ಧಪಡಿಸಿ',
    target: { view: 'workspace', subTab: 'workshop' },
  },
  {
    id: 'pricing',
    durationSec: 14,
    image: IMAGES.nestingDolls,
    stepTagEn: 'Chapter 3 · Fair Price',
    stepTagKn: 'ಅಧ್ಯಾಯ 3 · ನ್ಯಾಯಯುತ ಬೆಲೆ',
    titleEn: 'Price Your Toy in 4 Easy Numbers',
    titleKn: '4 ಸರಳ ಅಂಕಿಗಳಲ್ಲಿ ನ್ಯಾಯಯುತ ಬೆಲೆ ತಿಳಿಯಿರಿ',
    captionEn: 'Enter wood & colour cost, work hours, polish/box expenses, and batch count to get your fair direct price — plus AI advice.',
    captionKn: 'ಮರ-ಬಣ್ಣ ವೆಚ್ಚ, ಕೆಲಸದ ಗಂಟೆಗಳು, ಪಾಲಿಶ್-ಬಾಕ್ಸ್ ಖರ್ಚು ಮತ್ತು ಗೊಂಬೆಗಳ ಸಂಖ್ಯೆ ಹಾಕಿದರೆ ನ್ಯಾಯಯುತ ಬೆಲೆ ತಕ್ಷಣ ಸಿಗುತ್ತದೆ.',
    narrationEn: 'Open Price My Toy and enter just four simple numbers: wood and natural colour cost, total work hours, polish and box expenses, and how many toys you made. Tap Use Fair Price to fill your listing.',
    narrationKn: 'ಬೆಲೆ ಲೆಕ್ಕ ತೆರೆಯಿರಿ. ಮರ ಮತ್ತು ಬಣ್ಣದ ವೆಚ್ಚ, ಕೆಲಸದ ಗಂಟೆಗಳು, ಪಾಲಿಶ್ ಮತ್ತು ಬಾಕ್ಸ್ ಖರ್ಚು, ಹಾಗೂ ಗೊಂಬೆಗಳ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ ನ್ಯಾಯಯುತ ಬೆಲೆ ತಿಳಿಯಿರಿ.',
    ctaEn: 'Open Price My Toy',
    ctaKn: 'ಬೆಲೆ ಲೆಕ್ಕ ತೆರೆಯಿರಿ',
    target: { view: 'pricing' },
  },
  {
    id: 'publish',
    durationSec: 14,
    image: IMAGES.rockingHorse,
    stepTagEn: 'Chapter 4 · My Toys',
    stepTagKn: 'ಅಧ್ಯಾಯ 4 · ನನ್ನ ಗೊಂಬೆಗಳು',
    titleEn: 'List Toys & Download QR Passports',
    titleKn: 'ಗೊಂಬೆ ಸೇರಿಸಿ & QR ಪಾಸ್‌ಪೋರ್ಟ್ ಪಡೆಯಿರಿ',
    captionEn: 'Upload a toy photo, confirm stock and fair price, and publish. Download or print the QR tag — your private costs stay hidden.',
    captionKn: 'ಗೊಂಬೆಯ ಫೋಟೋ, ದಾಸ್ತಾನು ಮತ್ತು ಬೆಲೆ ಸೇರಿಸಿ ಪ್ರಕಟಿಸಿ. QR ಟ್ಯಾಗ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ — ಖಾಸಗಿ ವೆಚ್ಚ ರಹಸ್ಯವಾಗಿರುತ್ತದೆ.',
    narrationEn: 'Next, go to My Toys to upload a clear photo and publish. Every toy automatically gets a Q R Craft Passport you can download as an image or print, while your private production costs stay hidden.',
    narrationKn: 'ನಂತರ ನನ್ನ ಗೊಂಬೆಗಳು ವಿಭಾಗದಲ್ಲಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಪ್ರಕಟಿಸಿ. ಪ್ರತಿ ಗೊಂಬೆಗೂ ಕ್ಯೂಆರ್ ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ತಾನಾಗಿಯೇ ಸಿದ್ಧವಾಗುತ್ತದೆ, ಅದನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಮುದ್ರಿಸಬಹುದು.',
    ctaEn: 'Add a Toy',
    ctaKn: 'ಗೊಂಬೆ ಸೇರಿಸಿ',
    target: { view: 'workspace', subTab: 'products' },
  },
  {
    id: 'orders',
    durationSec: 12,
    image: IMAGES.woodenTrain,
    stepTagEn: 'Chapter 5 · Orders',
    stepTagKn: 'ಅಧ್ಯಾಯ 5 · ಆರ್ಡರ್‌ಗಳು',
    titleEn: 'Track Orders & Update Stock',
    titleKn: 'ಆರ್ಡರ್‌ಗಳನ್ನು ಗಮನಿಸಿ & ಸ್ಟಾಕ್ ನವೀಕರಿಸಿ',
    captionEn: 'See incoming buyer orders, mark progress from confirmed to crafting to shipped, and restock low items in one click.',
    captionKn: 'ಬಂದ ಆರ್ಡರ್‌ಗಳನ್ನು ನೋಡಿ, ತಯಾರಿಕೆ ಮತ್ತು ರವಾನೆ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಿ, ಹಾಗೂ ಕಡಿಮೆ ದಾಸ್ತಾನನ್ನು ತಕ್ಷಣ ಸೇರಿಸಿ.',
    narrationEn: 'Use the Orders tab to track incoming orders and mark them confirmed, crafting, shipped, or delivered. The dashboard also alerts you when stock gets low.',
    narrationKn: 'ಆರ್ಡರ್‌ಗಳು ವಿಭಾಗದಲ್ಲಿ ಗ್ರಾಹಕರ ಆರ್ಡರ್‌ಗಳನ್ನು ನೋಡಿ, ದೃಢೀಕರಣದಿಂದ ರವಾನೆವರೆಗೆ ಸ್ಥಿತಿಯನ್ನು ಸುಲಭವಾಗಿ ನವೀಕರಿಸಿ.',
    ctaEn: 'View Orders',
    ctaKn: 'ಆರ್ಡರ್‌ಗಳನ್ನು ನೋಡಿ',
    target: { view: 'workspace', subTab: 'orders' },
  },
  {
    id: 'help',
    durationSec: 12,
    image: IMAGES.spinningTops,
    stepTagEn: 'Chapter 6 · Support',
    stepTagKn: 'ಅಧ್ಯಾಯ 6 · ಸಹಾಯ',
    titleEn: 'Voice Helper, GI Docs & Schemes',
    titleKn: 'ಧ್ವನಿ ಸಹಾಯಕ, GI ದಾಖಲೆ & ಯೋಜನೆಗಳು',
    captionEn: 'Ask GombeSaathi in Kannada or English, check government artisan schemes, and organize GI verification documents.',
    captionKn: 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಗೊಂಬೆಸಾಥಿ ಜೊತೆ ಮಾತನಾಡಿ, ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು ಮತ್ತು GI ದಾಖಲೆಗಳನ್ನು ನೋಡಿ.',
    narrationEn: 'Anytime you need guidance, open Help and G I to talk with GombeSaathi in Kannada or English, explore government artisan schemes, and submit your G I documents.',
    narrationKn: 'ಯಾವಾಗ ಬೇಕಾದರೂ ಸಹಾಯ ಬೇಕಿದ್ದರೆ ಸಹಾಯ ಮತ್ತು ಜಿಐ ಮೆನು ತೆರೆಯಿರಿ. ಗೊಂಬೆಸಾಥಿ ಜೊತೆ ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ.',
    ctaEn: 'Ask GombeSaathi',
    ctaKn: 'ಗೊಂಬೆಸಾಥಿ ತೆರೆಯಿರಿ',
    target: { view: 'gombesaathi' },
  },
];

const TOTAL_SECONDS = TUTORIAL_STEPS.reduce((s, st) => s + st.durationSec, 0);

interface ArtisanTutorialPlayerProps {
  lang: Language;
  open: boolean;
  onClose: () => void;
  onJumpTo: (view: AppView, subTab?: WorkspaceSubTab) => void;
}

export function ArtisanTutorialPlayer({
  lang,
  open,
  onClose,
  onJumpTo,
}: ArtisanTutorialPlayerProps) {
  const [videoLang, setVideoLang] = useState<Language>(lang);
  const kn = videoLang === 'kn';
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [elapsedInStep, setElapsedInStep] = useState(0);
  const [speechDone, setSpeechDone] = useState(false);

  const timerRef = useRef<number | null>(null);
  const advanceTimeoutRef = useRef<number | null>(null);
  const speechDoneRef = useRef(false);
  const activeRunIdRef = useRef(0);

  const step = TUTORIAL_STEPS[stepIdx];

  const clearTimers = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (advanceTimeoutRef.current) {
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  };

  // Sync default video language when modal opens
  useEffect(() => {
    if (!open) {
      activeRunIdRef.current += 1;
      stopSpeaking();
      clearTimers();
      return;
    }
    setVideoLang(lang);
    setStepIdx(0);
    setElapsedInStep(0);
    setSpeechDone(false);
    speechDoneRef.current = false;
    setPlaying(true);
    return () => {
      activeRunIdRef.current += 1;
      stopSpeaking();
      clearTimers();
    };
  }, [open, lang]);

  const advanceToNext = useCallback(() => {
    setElapsedInStep(0);
    setSpeechDone(false);
    speechDoneRef.current = false;
    setStepIdx((i) => {
      if (i < TUTORIAL_STEPS.length - 1) return i + 1;
      setPlaying(false);
      return i;
    });
  }, []);

  // Speak full narration for current chapter and wait for audio to finish before advancing
  useEffect(() => {
    if (!open) return;
    activeRunIdRef.current += 1;
    const runId = activeRunIdRef.current;

    if (advanceTimeoutRef.current) {
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }

    if (!playing || !voiceOn) {
      stopSpeaking();
      return;
    }

    speechDoneRef.current = false;
    setSpeechDone(false);
    const target = TUTORIAL_STEPS[stepIdx];
    const started = speakText(kn ? target.narrationKn : target.narrationEn, videoLang, () => {
      if (activeRunIdRef.current !== runId) return;
      speechDoneRef.current = true;
      setSpeechDone(true);
      setElapsedInStep(target.durationSec);
      advanceTimeoutRef.current = window.setTimeout(() => {
        if (activeRunIdRef.current !== runId) return;
        if (stepIdx < TUTORIAL_STEPS.length - 1) {
          advanceToNext();
        } else {
          setPlaying(false);
        }
      }, 650);
    });

    if (!started) {
      // Browser lacks SpeechSynthesis: let normal duration timer drive advancement
      speechDoneRef.current = true;
      setSpeechDone(true);
    }
  }, [open, stepIdx, playing, voiceOn, kn, videoLang, advanceToNext]);

  // Escape & Space keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Smooth progress ticker: when Voice is ON, waits up to 24s max so speech NEVER gets cut off mid-sentence!
  useEffect(() => {
    if (!open || !playing) return;
    if (timerRef.current) window.clearInterval(timerRef.current);

    const maxWaitSec = voiceOn ? Math.max(step.durationSec + 10, 22) : step.durationSec;

    timerRef.current = window.setInterval(() => {
      setElapsedInStep((prev) => {
        const next = prev + 0.1;
        // When voice is OFF, advance strictly on chapter duration
        if (!voiceOn && next >= step.durationSec) {
          if (stepIdx < TUTORIAL_STEPS.length - 1) {
            advanceToNext();
            return 0;
          }
          setPlaying(false);
          return step.durationSec;
        }
        // When voice is ON, hold cleanly at 98% until speech finishes (or maxWaitSec safety fallback)
        if (voiceOn && !speechDoneRef.current) {
          if (next >= maxWaitSec) {
            stopSpeaking();
            if (stepIdx < TUTORIAL_STEPS.length - 1) {
              advanceToNext();
              return 0;
            }
            setPlaying(false);
            return step.durationSec;
          }
          return Math.min(next, step.durationSec * 0.96);
        }
        return Math.min(next, step.durationSec);
      });
    }, 100);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, playing, voiceOn, stepIdx, step.durationSec, advanceToNext]);

  if (!open) return null;

  const prevElapsed = TUTORIAL_STEPS.slice(0, stepIdx).reduce((s, st) => s + st.durationSec, 0);
  const clampedStepElapsed = Math.min(elapsedInStep, step.durationSec);
  const overallElapsed = Math.min(TOTAL_SECONDS, prevElapsed + clampedStepElapsed);
  const overallPct = (overallElapsed / TOTAL_SECONDS) * 100;

  const goToStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, idx));
    stopSpeaking();
    clearTimers();
    speechDoneRef.current = false;
    setSpeechDone(false);
    setStepIdx(clamped);
    setElapsedInStep(0);
  };

  const handleRestart = () => {
    stopSpeaking();
    clearTimers();
    speechDoneRef.current = false;
    setSpeechDone(false);
    setStepIdx(0);
    setElapsedInStep(0);
    setPlaying(true);
  };

  const handleSwitchVideoLang = (next: Language) => {
    if (next === videoLang) return;
    stopSpeaking();
    clearTimers();
    speechDoneRef.current = false;
    setSpeechDone(false);
    setElapsedInStep(0);
    setVideoLang(next);
    setPlaying(true);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * TOTAL_SECONDS;
    let acc = 0;
    for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
      const dur = TUTORIAL_STEPS[i].durationSec;
      if (targetSec <= acc + dur || i === TUTORIAL_STEPS.length - 1) {
        stopSpeaking();
        clearTimers();
        speechDoneRef.current = false;
        setSpeechDone(false);
        setStepIdx(i);
        setElapsedInStep(Math.min(dur, Math.max(0, targetSec - acc)));
        return;
      }
      acc += dur;
    }
  };

  const fmtTime = (sec: number) => {
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const finished = stepIdx === TUTORIAL_STEPS.length - 1 && !playing && (speechDone || elapsedInStep >= step.durationSec);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={kn ? 'ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್ ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ' : 'Artisan Portal Guided Tutorial'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1711]/75 backdrop-blur-sm p-3 sm:p-6"
      onClick={() => {
        stopSpeaking();
        onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl shadow-2xl overflow-hidden animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with explicit English | ಕನ್ನಡ Video Language Switcher */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-[#FAF4E8] border-b border-[#E2D4BA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B33B22]">
              {kn ? 'ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ · ಕನ್ನಡ ಆವೃತ್ತಿ' : 'Interactive Walkthrough · Audio Synced'}
            </p>
            <h2 className="font-display text-base sm:text-xl font-semibold text-[#1E1711] truncate">
              {kn ? 'ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್ ಬಳಸುವ ವಿಧಾನ' : 'How to Use Your Artisan Portal'}
            </h2>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto">
            <div
              className="inline-flex items-center p-0.5 rounded-full bg-[#F0E6D2] border border-[#E2D4BA] text-[11px] font-semibold"
              role="group"
              aria-label="Tutorial video language"
            >
              <button
                type="button"
                onClick={() => handleSwitchVideoLang('en')}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                  videoLang === 'en' ? 'bg-[#134739] text-[#FFFDF8]' : 'text-[#5D5044] hover:text-[#1E1711]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleSwitchVideoLang('kn')}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                  videoLang === 'kn' ? 'bg-[#134739] text-[#FFFDF8]' : 'text-[#5D5044] hover:text-[#1E1711]'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              aria-label={kn ? 'ಮುಚ್ಚಿ' : 'Close tutorial'}
              className="w-9 h-9 rounded-full border border-[#E2D4BA] bg-[#FFFDF8] text-[#1E1711] hover:bg-[#F0E6D2] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Framed Responsive Video Stage */}
        <div className="relative w-full aspect-[16/9] max-h-[54dvh] min-h-[220px] bg-[#1E1711] overflow-hidden select-none shrink">
          <SafeImage
            key={`${step.id}-${videoLang}`}
            src={step.image}
            alt={kn ? step.titleKn : step.titleEn}
            className={`w-full h-full object-cover ${step.id === 'profile' ? 'object-top' : 'object-center'} ${playing ? 'tutorial-kenburns' : ''}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1E1711]/92 via-[#1E1711]/40 to-[#1E1711]/15" />

          {/* Top-left chapter label + audio speaking indicator */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-5 flex flex-wrap items-center gap-2 z-10">
            <span className="px-3 py-1 rounded-full bg-[#B33B22] text-white text-[11px] font-semibold shadow-sm">
              {kn ? step.stepTagKn : step.stepTagEn}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1E1711]/70 text-[#FAF4E8] text-[11px] font-mono tabular-nums backdrop-blur-xs">
              {stepIdx + 1} / {TUTORIAL_STEPS.length}
            </span>
          </div>

          {/* Clickable center play/pause */}
          <button
            type="button"
            onClick={() => {
              if (finished) {
                handleRestart();
              } else {
                setPlaying((p) => !p);
              }
            }}
            aria-label={playing ? (kn ? 'ನಿಲ್ಲಿಸಿ' : 'Pause walkthrough') : (kn ? 'ಪ್ಲೇ ಮಾಡಿ' : 'Play walkthrough')}
            className="absolute inset-0 flex items-center justify-center pb-16 sm:pb-0 cursor-pointer group z-0"
          >
            {!playing && (
              <span className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#B33B22]/95 text-white flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                {finished ? <RotateCcw className="w-5 h-5 sm:w-7 sm:h-7" /> : <Play className="w-5 h-5 sm:w-7 sm:h-7 ml-0.5 sm:ml-1" />}
              </span>
            )}
          </button>

          {/* Subtitle / Caption Overlay */}
          <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 space-y-2 pointer-events-none z-10">
            <h3 className="font-display text-lg sm:text-2xl lg:text-3xl font-semibold text-[#FFFDF8] leading-snug drop-shadow-sm max-w-2xl">
              {kn ? step.titleKn : step.titleEn}
            </h3>
            <p className="text-xs sm:text-sm text-[#FAF4E8]/95 leading-relaxed max-w-2xl line-clamp-2 sm:line-clamp-none">
              {kn ? step.captionKn : step.captionEn}
            </p>
            <div className="pt-0.5 pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onClose();
                  onJumpTo(step.target.view, step.target.subTab);
                }}
                className="lacquer-sheen inline-flex items-center gap-1.5 px-4 py-1.5 sm:py-2 rounded-full bg-[#E6B85C] text-[#1E1711] text-xs font-bold hover:bg-[#D9A744] transition-colors cursor-pointer shadow-md"
              >
                {kn ? step.ctaKn : step.ctaEn}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrubber & Playback Controls */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-[#1E1711] text-[#FAF4E8] space-y-2 shrink-0">
          <div
            role="slider"
            tabIndex={0}
            aria-label={kn ? 'ಟ್ಯುಟೋರಿಯಲ್ ಸಮಯ' : 'Walkthrough timeline'}
            aria-valuemin={0}
            aria-valuemax={TOTAL_SECONDS}
            aria-valuenow={Math.round(overallElapsed)}
            onClick={handleSeek}
            className="h-2 w-full rounded-full bg-white/20 cursor-pointer relative overflow-hidden"
          >
            <div
              className="h-full bg-[#E6B85C] rounded-full transition-[width] duration-100"
              style={{ width: `${overallPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  if (finished) {
                    handleRestart();
                  } else {
                    setPlaying((p) => !p);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
              >
                {finished ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{kn ? 'ಮತ್ತೆ ನೋಡಿ' : 'Replay'}</span>
                  </>
                ) : playing ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>{kn ? 'ನಿಲ್ಲಿಸಿ' : 'Pause'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{kn ? 'ಪ್ಲೇ' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => goToStep(stepIdx - 1)}
                disabled={stepIdx === 0}
                aria-label={kn ? 'ಹಿಂದಿನ ಅಧ್ಯಾಯ' : 'Previous chapter'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => goToStep(stepIdx + 1)}
                disabled={stepIdx === TUTORIAL_STEPS.length - 1}
                aria-label={kn ? 'ಮುಂದಿನ ಅಧ್ಯಾಯ' : 'Next chapter'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <span className="font-mono text-[11px] text-[#FAF4E8]/80 tabular-nums ml-1">
                {fmtTime(overallElapsed)} / {fmtTime(TOTAL_SECONDS)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (voiceOn) {
                    stopSpeaking();
                    setVoiceOn(false);
                  } else {
                    setVoiceOn(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                {voiceOn ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#E6B85C]" />
                    <span>{kn ? 'ಧ್ವನಿ ಆನ್' : 'Voice On'}</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[#FAF4E8]/70" />
                    <span>{kn ? 'ಧ್ವನಿ ಆಫ್' : 'Voice Off'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Chapter Strip */}
        <div className="px-4 sm:px-6 py-3 bg-[#FAF4E8] border-t border-[#E2D4BA] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {TUTORIAL_STEPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                goToStep(idx);
                setPlaying(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                idx === stepIdx
                  ? 'bg-[#134739] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] border border-[#E2D4BA] text-[#5D5044] hover:text-[#1E1711] hover:bg-[#F0E6D2]'
              }`}
            >
              {idx + 1}. {kn ? st.stepTagKn.split('·')[1]?.trim() || st.titleKn : st.stepTagEn.split('·')[1]?.trim() || st.titleEn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
