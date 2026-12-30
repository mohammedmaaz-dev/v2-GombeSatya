import { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { Language, MarketObservation, Order, Product, UserProfile } from '../types/domain';
import type { PricingInputs } from '../lib/pricing';
import { answerGombeSaathiLocal } from '../lib/gombesaathiLocal';
import { speakText, stopSpeaking } from '../lib/accessibility';
import { useT } from '../lib/i18n';

interface GombeSaathiViewProps {
  lang: Language;
  user: UserProfile | null;
  products: Product[];
  orders: Order[];
  wishlistCount: number;
  observations: MarketObservation[];
  recentPricing: PricingInputs;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  topic?: string;
  suggestions?: string[];
}

const SUGGESTIONS_EN = [
  'How should I price this product?',
  'Explain markup vs gross margin',
  'What if wood cost increases by 20%?',
  'Compare with similar market prices',
  'Check my orders and wishlist',
];

const SUGGESTIONS_KN = [
  'ನ್ಯಾಯಯುತ ಬೆಲೆ ಎಷ್ಟು?',
  'ಮಾರ್ಕಪ್ ಮತ್ತು ಮಾರ್ಜಿನ್ ವ್ಯತ್ಯಾಸ',
  'ಮರದ ವೆಚ್ಚ 20% ಹೆಚ್ಚಾದರೆ ಏನಾಗುತ್ತದೆ?',
  'ಮಾರುಕಟ್ಟೆ ಬೆಲೆಯೊಂದಿಗೆ ಹೋಲಿಸಿ',
  'ಆರ್ಡರ್ ಮತ್ತು ಇಷ್ಟದ ಪಟ್ಟಿ ವಿವರ',
];

export function GombeSaathiView({
  lang,
  products,
  orders,
  wishlistCount,
  observations,
  recentPricing,
}: GombeSaathiViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns, thinking]);

  useEffect(() => () => stopSpeaking(), []);

  const ask = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || thinking) return;
    setVoiceError(null);
    setTurns((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setThinking(true);

    setTimeout(() => {
      const reply = answerGombeSaathiLocal(trimmed, {
        lang,
        products,
        orders,
        wishlistCount,
        observations,
        pricing: recentPricing,
      });
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', text: reply.answer, topic: reply.topic, suggestions: reply.suggestions },
      ]);
      setThinking(false);
    }, 320);
  };

  const handleVoiceInput = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceError(kn ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ.' : 'Voice input is not supported in this browser.');
      return;
    }
    const recognition = new Rec();
    recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) setQuestion(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const toggleReadAloud = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    speakText(text, lang, () => setSpeakingIdx(null));
    setSpeakingIdx(idx);
  };

  const suggestions = kn ? SUGGESTIONS_KN : SUGGESTIONS_EN;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="border-b border-[#DFD5C5] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#B57612] inline-flex items-center gap-1.5 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            {kn ? 'ದ್ವಿಭಾಷಾ ಧ್ವನಿ ಬೆಲೆ ಸಹಾಯಕ' : 'Bilingual Voice Pricing Assistant'}
          </p>
          <h1 className="font-display text-3xl text-[#1B1612]">{t('workspaceAi')}</h1>
          <p className="text-sm text-[#5A4E42] mt-1">
            {kn
              ? 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಬೆಲೆ ಪ್ರಯೋಗಾಲಯದ ಮಾಹಿತಿ, ಆರ್ಡರ್‌ಗಳು ಮತ್ತು ಮಾರುಕಟ್ಟೆ ದರಗಳನ್ನು ತಕ್ಷಣ ವಿಶ್ಲೇಷಿಸುತ್ತದೆ.'
              : 'Reads your live Pricing Lab figures, orders, wishlist, and market observations instantly in English or Kannada.'}
          </p>
        </div>
        {turns.length > 0 && (
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setSpeakingIdx(null);
              setTurns([]);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl hover:bg-[#EEE7D9] whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {kn ? 'ಹೊಸ ಸಂಭಾಷಣೆ' : 'Clear Chat'}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            className="text-left px-3 py-1.5 text-xs font-medium bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl hover:bg-[#EEE7D9] transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-6 min-h-[340px] max-h-[520px] overflow-y-auto space-y-4"
      >
        {turns.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <svg viewBox="0 0 64 64" className="w-14 h-14 mx-auto animate-float-slow" aria-hidden="true">
              <circle cx="32" cy="32" r="28" fill="#EEE7D9" stroke="#DFD5C5" strokeWidth="1.5" />
              <circle cx="32" cy="32" r="18" fill="none" stroke="#134739" strokeWidth="4" />
              <circle cx="32" cy="32" r="10" fill="none" stroke="#B57612" strokeWidth="3.5" />
              <circle cx="32" cy="32" r="4" fill="#A93F28" />
            </svg>
            <p className="text-sm font-semibold text-[#1B1612]">
              {kn ? 'ನಮಸ್ಕಾರ! ನಾನು ಗೊಂಬೆಸಾಥಿ.' : 'Namaskara! Ask GombeSaathi anything.'}
            </p>
            <p className="text-xs text-[#5A4E42] max-w-md mx-auto leading-relaxed">
              {kn
                ? 'ಬೆಲೆ, ಮಾರ್ಕಪ್, ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ, ಆರ್ಡರ್‌ಗಳು ಅಥವಾ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಮೇಲಿನ ಬಟನ್ ಒತ್ತಿ ಅಥವಾ ಮಾತನಾಡಿ.'
                : 'Tap a quick prompt, type a question, or use the microphone button in English or Kannada.'}
            </p>
          </div>
        ) : (
          turns.map((turn, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-4 text-sm leading-relaxed animate-fade-up ${
                turn.role === 'user'
                  ? 'bg-[#134739] text-white ml-auto max-w-[82%]'
                  : 'bg-[#F7F3EB] border border-[#DFD5C5] text-[#1B1612] mr-auto max-w-[92%] space-y-2'
              }`}
            >
              {turn.topic && <p className="text-[11px] font-semibold text-[#B57612]">{turn.topic}</p>}
              <p className="whitespace-pre-wrap">{turn.text}</p>
              {turn.role === 'assistant' && (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleReadAloud(turn.text, idx)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
                  >
                    {speakingIdx === idx ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-[#A93F28]" />
                        {t('stopAudio')}
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        {t('readAloud')}
                      </>
                    )}
                  </button>
                  {turn.suggestions?.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => ask(sug)}
                      className="text-xs text-[#5A4E42] hover:text-[#134739] underline underline-offset-2 cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {thinking && (
          <div className="bg-[#F7F3EB] text-[#5A4E42] mr-auto max-w-[180px] rounded-2xl px-4 py-3 text-xs flex items-center gap-2">
            <span>{kn ? 'ಲೆಕ್ಕ ಹಾಕುತ್ತಿದೆ' : 'Calculating'}</span>
            <span className="font-mono tracking-widest">...</span>
          </div>
        )}
      </div>

      {voiceError && <p className="text-xs text-[#A93F28] font-medium">{voiceError}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={kn ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ...' : 'Ask about pricing, wood costs, orders, GI, or schemes...'}
          className="flex-1 px-4 py-2.5 text-sm bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
        />
        <button
          type="button"
          onClick={handleVoiceInput}
          aria-label={t('voiceStart')}
          className={`px-3 py-2.5 rounded-xl border bg-[#FFFDF9] hover:bg-[#EEE7D9] cursor-pointer ${
            listening ? 'text-[#A93F28] border-[#A93F28]' : 'text-[#1B1612] border-[#DFD5C5]'
          }`}
        >
          <Mic className="w-4 h-4" />
        </button>
        <button
          type="submit"
          disabled={thinking}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#134739] text-white rounded-xl hover:bg-[#0D352A] disabled:opacity-60 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {kn ? 'ಕಳುಹಿಸಿ' : 'Ask'}
        </button>
      </form>
    </div>
  );
}
