import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  Landmark,
  Layers,
  Mail,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ArtisanProfile, KnowledgeArticle, Language, Product } from '../types/domain';
import { IMAGES } from '../data/seedCatalog';
import { formatINR } from '../lib/format';
import { localizeCategory, localizeText, STATUS_LABELS, useT } from '../lib/i18n';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';
import { ChannapatnaPin, Reveal } from './ScrollEffects';

interface HomeViewProps {
  lang: Language;
  isBuyer?: boolean;
  products: Product[];
  artisans: ArtisanProfile[];
  articles: KnowledgeArticle[];
  getCartQty: (productId: string) => number;
  onNavigate: (
    view:
      | 'marketplace'
      | 'artisans'
      | 'knowledge'
      | 'pricing'
      | 'schemes'
      | 'gombesaathi'
      | 'workspace'
      | 'contact',
  ) => void;
  onOpenPortal: (role: 'artisan' | 'customer' | 'admin') => void;
  onSelectProduct: (product: Product) => void;
  onSelectArtisan: (artisan: ArtisanProfile) => void;
  onAddToBag: (product: Product) => void;
  onUpdateCartQty: (product: Product, delta: number) => void;
}

const HERO_SLIDES = [
  {
    id: 'tops',
    image: IMAGES.spinningTops,
    tag: 'Channapatna Spinning Tops',
    tagKn: 'ಚನ್ನಪಟ್ಟಣ ಬುಗುರಿ ಸೆಟ್',
    fairPrice: 560,
    oldPrice: 270,
    gain: 290,
  },
  {
    id: 'dolls',
    image: IMAGES.nestingDolls,
    tag: 'Wooden Nesting Dolls',
    tagKn: 'ಗೂಡು ಗೊಂಬೆಗಳು',
    fairPrice: 1240,
    oldPrice: 595,
    gain: 645,
  },
  {
    id: 'horse',
    image: IMAGES.rockingHorse,
    tag: 'Heirloom Rocking Horse',
    tagKn: 'ಸಾಂಪ್ರದಾಯಿಕ ಸವಾರಿ ಕುದುರೆ',
    fairPrice: 3450,
    oldPrice: 1656,
    gain: 1794,
  },
  {
    id: 'elephant',
    image: IMAGES.elephantPair,
    tag: 'Lacquered Elephant Pair',
    tagKn: 'ಅರಗು ಆನೆ ಜೋಡಿ',
    fairPrice: 1480,
    oldPrice: 710,
    gain: 770,
  },
];

const FAIR_PRICE_EXAMPLES = [
  {
    id: 'tops',
    label: 'Spinning Tops',
    labelKn: 'ಬುಗುರಿ ಸೆಟ್',
    cost: 245,
    middleman: 270,
    direct: 560,
  },
  {
    id: 'dolls',
    label: 'Nesting Dolls',
    labelKn: 'ಗೂಡು ಗೊಂಬೆಗಳು',
    cost: 680,
    middleman: 595,
    direct: 1240,
  },
  {
    id: 'elephant',
    label: 'Elephant Pair',
    labelKn: 'ಆನೆ ಜೋಡಿ',
    cost: 820,
    middleman: 710,
    direct: 1480,
  },
];

const NATURAL_DYES = [
  {
    key: 'turmeric',
    label: 'Turmeric Gold',
    labelKn: 'ಅರಿಶಿನ ಬಂಗಾರ',
    hex: '#C27E14',
    source: 'Curcuma longa rhizome & natural lac resin',
    sourceKn: 'ಅರಿಶಿನ ಬೇರು ಮತ್ತು ನೈಸರ್ಗಿಕ ಅರಗು ರೆಸಿನ್',
  },
  {
    key: 'forest',
    label: 'Forest Lac',
    labelKn: 'ಕಾಡು ಹಸಿರು',
    hex: '#134739',
    source: 'Indigo extract blended over warm turmeric lac',
    sourceKn: 'ಅರಿಶಿನ ಅರಗಿನ ಮೇಲೆ ನೀಲಿ ಸಸ್ಯದ ಮಿಶ್ರಣ',
  },
  {
    key: 'kumkum',
    label: 'Kumkum Vermilion',
    labelKn: 'ಕುಂಕುಮ ಕೆಂಪು',
    hex: '#B33B22',
    source: 'Traditional mineral kumkum & heated shellac',
    sourceKn: 'ಸಾಂಪ್ರದಾಯಿಕ ಕುಂಕುಮ ಮತ್ತು ಬಿಸಿ ಶೆಲಾಕ್',
  },
  {
    key: 'indigo',
    label: 'Deep Indigo',
    labelKn: 'ನೀಲಿ',
    hex: '#224963',
    source: 'Indigofera tinctoria natural botanical pigment',
    sourceKn: 'ಇಂಡಿಗೊಫೆರಾ ನೈಸರ್ಗಿಕ ಸಸ್ಯ ವರ್ಣದ್ರವ್ಯ',
  },
  {
    key: 'walnut',
    label: 'Walnut Bark',
    labelKn: 'ಅಕ್ರೋಟ್ ಕಂದು',
    hex: '#5E4234',
    source: 'Iron-rich earth pigment & dark seed lac',
    sourceKn: 'ಕಬ್ಬಿಣಾಂಶದ ಮಣ್ಣು ಮತ್ತು ಗಾಢ ಅರಗು',
  },
];

const CRAFT_STEPS = [
  {
    step: '01',
    title: 'Seasoned Aale Mara',
    titleKn: 'ಒಣಗಿಸಿದ ಆಲೆ ಮರ',
    detail: 'Wrightia tinctoria logs are air-seasoned so ivory wood turns smoothly without splintering.',
    detailKn: 'ಆಲೆ ಮರವನ್ನು ಗಾಳಿಯಲ್ಲಿ ಒಣಗಿಸುವುದರಿಂದ ಗೊಂಬೆಗಳು ಬಿರುಕು ಬಿಡದೆ ನುಣುಪಾಗಿರುತ್ತವೆ.',
  },
  {
    step: '02',
    title: 'Pedal Lathe Turning',
    titleKn: 'ಲೇಥ್ ಯಂತ್ರ ಕೆತ್ತನೆ',
    detail: 'Skilled hands shape curved dolls, wheels, and nested lids using balanced steel chisels.',
    detailKn: 'ಕುಶಲಕರ್ಮಿಗಳು ಸಮತೋಲಿತ ಲೇಥ್ ಮೇಲೆ ಗೊಂಬೆಗಳು, ಚಕ್ರಗಳು ಮತ್ತು ಮುಚ್ಚಳಗಳನ್ನು ರೂಪಿಸುತ್ತಾರೆ.',
  },
  {
    step: '03',
    title: 'Friction Lacquering',
    titleKn: 'ನೈಸರ್ಗಿಕ ಅರಗು ಬಣ್ಣ',
    detail: 'Botanical lac sticks melt cleanly via spinning friction heat and polish with screw-pine leaves.',
    detailKn: 'ಅರಗು ಕಡ್ಡಿಗಳನ್ನು ತಿರುಗುವ ಮರಕ್ಕೆ ಒತ್ತಿ ಘರ್ಷಣೆಯ ಶಾಖದಿಂದ ಬಣ್ಣ ಹಚ್ಚಿ ಕೇದಗೆ ಎಲೆಯಿಂದ ಹೊಳಪು ನೀಡಲಾಗುತ್ತದೆ.',
  },
  {
    step: '04',
    title: 'QR Origin Passport',
    titleKn: 'QR ಮೂಲ ಪಾಸ್‌ಪೋರ್ಟ್',
    detail: 'Each finished batch carries its maker’s story, origin, and transparent fair price.',
    detailKn: 'ಪ್ರತಿ ಉತ್ಪನ್ನಕ್ಕೂ ತಯಾರಕರ ಕಥೆ, ಊರು ಮತ್ತು ನ್ಯಾಯಯುತ ಬೆಲೆ ತೋರಿಸುವ QR ಪಾಸ್‌ಪೋರ್ಟ್ ಇರುತ್ತದೆ.',
  },
];

export function HomeView({
  lang,
  products,
  artisans,
  articles,
  getCartQty,
  onNavigate,
  onOpenPortal,
  onSelectProduct,
  onSelectArtisan,
  onAddToBag,
  onUpdateCartQty,
  isBuyer = false,
}: HomeViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [heroIdx, setHeroIdx] = useState(0);
  const [exampleIdx, setExampleIdx] = useState(1);
  const [activeStep, setActiveStep] = useState(0);
  const [activeDye, setActiveDye] = useState(NATURAL_DYES[0]);

  const featuredProducts = products.filter((p) => p.isPublished).slice(0, 4);
  const featuredArtisans = artisans.slice(0, 3);
  const featuredArticles = articles.slice(0, 3);
  const activeSlide = HERO_SLIDES[heroIdx];
  const example = FAIR_PRICE_EXAMPLES[exampleIdx];
  const extraKept = example.direct - example.middleman;
  const middlemanPct = Math.round((example.middleman / example.direct) * 100);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-20 pb-20">
      {/* Sunlit Heritage Hero — Warm Channapatna Aesthetic + Artisan-First Clarity */}
      <section className="relative overflow-hidden hero-sunlit-bg border-b border-[#E2D4BA]">
        {/* Decorative rotating concentric lathe rings top-right */}
        <svg
          viewBox="0 0 280 280"
          className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 sm:w-80 sm:h-80 sm:-top-16 sm:-right-14 opacity-45 lathe-ring-spin"
          aria-hidden="true"
        >
          <circle cx="140" cy="140" r="126" fill="none" stroke="#B33B22" strokeWidth="1.2" opacity="0.35" />
          <circle cx="140" cy="140" r="102" fill="none" stroke="#C27E14" strokeWidth="1.2" opacity="0.45" strokeDasharray="6 6" />
          <circle cx="140" cy="140" r="78" fill="none" stroke="#B33B22" strokeWidth="1.2" opacity="0.35" />
          <circle cx="140" cy="140" r="54" fill="none" stroke="#134739" strokeWidth="1.2" opacity="0.35" />
          <circle cx="140" cy="140" r="30" fill="none" stroke="#C27E14" strokeWidth="1.2" opacity="0.5" />
        </svg>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-22 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
            {/* Left Artisan-First Story */}
            <div className="lg:col-span-6 space-y-5 sm:space-y-6 animate-fade-up">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B33B22]">
                {kn ? 'ಚನ್ನಪಟ್ಟಣ · ಕರ್ನಾಟಕ · ಕುಶಲಕರ್ಮಿಗಳ ವೇದಿಕೆ' : 'Channapatna · Karnataka · Artisan Ecosystem'}
              </p>

              <h1 className="font-display text-[2.2rem] sm:text-6xl lg:text-[4.05rem] text-[#1E1711] leading-[1.08] tracking-tight">
                {kn ? (
                  <>
                    <em className="italic text-[#B33B22] font-semibold">ನ್ಯಾಯಯುತ</em> ಬೆಲೆ,
                    <br />
                    ಸಂತೋಷದ ಕುಶಲಕರ್ಮಿ,
                    <br />
                    ಸಾಂಪ್ರದಾಯಿಕ ಕಲೆ.
                  </>
                ) : (
                  <>
                    <em className="italic text-[#B33B22] font-semibold">Fair</em> prices,
                    <br />
                    proud artisans,
                    <br />
                    living tradition.
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-[1.05rem] text-[#5D5044] leading-relaxed max-w-lg">
                {kn
                  ? 'ಚನ್ನಪಟ್ಟಣದ ಮರದ ಗೊಂಬೆ ಕುಶಲಕರ್ಮಿಗಳಿಗಾಗಿ ಸರಳ ವೇದಿಕೆ. ಮರ, ಅರಗು ಮತ್ತು ಶ್ರಮದ ನಿಜವಾದ ಬೆಲೆಯನ್ನು ತಕ್ಷಣ ತಿಳಿದು ಮಧ್ಯವರ್ತಿಗಳಿಲ್ಲದೆ ನೇರವಾಗಿ ಮಾರಾಟ ಮಾಡಿ.'
                  : 'Built first for Channapatna wooden-toy makers. Know your true making cost in rupees, keep more from every direct sale, and share each toy’s story with a QR Passport.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenPortal('artisan')}
                  className="lacquer-sheen inline-flex items-center justify-center gap-2 px-5 sm:px-7 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold bg-[#B33B22] text-white rounded-full hover:bg-[#96301A] shadow-md shadow-[#B33B22]/25 transition-all cursor-pointer active:scale-[0.98] min-h-[44px] sm:min-h-[48px]"
                >
                  {kn ? 'ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ' : 'Open Artisan Portal'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace')}
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold text-[#1E1711] bg-[#FFFDF8] border border-[#D8C7A8] rounded-full hover:bg-[#F0E6D2] transition-colors cursor-pointer min-h-[44px] sm:min-h-[48px]"
                >
                  {kn ? 'ಗೊಂಬೆಗಳನ್ನು ನೋಡಿ' : 'Browse Toys'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-[#5D5044]">
                {!isBuyer && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('pricing')}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#134739] hover:underline cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      {kn ? 'ಬೆಲೆ ಲೆಕ್ಕ ಹಾಕಿ' : 'Simple Price Calculator'}
                    </button>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{kn ? 'ಕನ್ನಡ & ಇಂಗ್ಲಿಷ್' : 'EN & ಕನ್ನಡ'}</span>
                <span aria-hidden="true">·</span>
                <span>{kn ? 'ಉಚಿತ ಬಳಕೆ' : 'Free for artisans'}</span>
              </div>
            </div>

            {/* Right: Signature Arched Frame + Orbiting Ring + Floating Fair Price Card */}
            <div className="lg:col-span-6 relative flex justify-center animate-fade-up-delay-1">
              <div className="relative w-full max-w-[430px]">
                {/* Orbiting golden lathe ring accent bottom-left */}
                <svg
                  viewBox="0 0 120 120"
                  className="pointer-events-none hidden sm:block absolute -left-9 bottom-16 w-28 h-28 z-10 lathe-ring-reverse"
                  aria-hidden="true"
                >
                  <circle cx="60" cy="60" r="54" fill="none" stroke="#C27E14" strokeWidth="1.2" opacity="0.7" />
                  <circle cx="60" cy="60" r="42" fill="none" stroke="#C27E14" strokeWidth="1.1" opacity="0.55" strokeDasharray="4 4" />
                  <circle cx="60" cy="60" r="30" fill="none" stroke="#B33B22" strokeWidth="1.1" opacity="0.55" />
                  <circle cx="60" cy="60" r="18" fill="none" stroke="#134739" strokeWidth="1" opacity="0.5" />
                </svg>

                {/* Arch-masked rotating craft showcase */}
                <div className="arch-frame overflow-hidden aspect-[4/4.35] bg-[#EEDBB5] border-4 border-[#FFFDF8] shadow-2xl shadow-[#4D3121]/18 relative">
                  <SafeImage
                    key={activeSlide.id}
                    src={activeSlide.image}
                    alt={kn ? activeSlide.tagKn : activeSlide.tag}
                    className="w-full h-full object-cover animate-fade-up"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1E1711]/35 to-transparent" />
                </div>

                {/* Slide selector dots */}
                <div className="flex items-center justify-center gap-2 mt-4">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setHeroIdx(idx)}
                      aria-label={s.tag}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === heroIdx ? 'w-7 bg-[#B33B22]' : 'w-2 bg-[#D3BFA0] hover:bg-[#B33B22]/60'
                      }`}
                    />
                  ))}
                </div>

                {/* Gently floating Fair Price comparison card */}
                <button
                  type="button"
                  onClick={() => onNavigate(isBuyer ? 'marketplace' : 'pricing')}
                  className="text-left w-full mt-4 sm:mt-0 sm:w-auto sm:absolute sm:-bottom-5 sm:left-6 sm:min-w-[270px] bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-4 shadow-xl shadow-[#1E1711]/12 sm:animate-float-slow hover:border-[#134739]/50 transition-colors cursor-pointer z-20"
                >
                  <p className="text-[11px] font-semibold text-[#5D5044]">
                    {kn ? activeSlide.tagKn : activeSlide.tag}
                  </p>
                  <div className="flex items-baseline justify-between gap-4 mt-1">
                    <span className="font-display text-2xl sm:text-3xl font-bold text-[#134739] tabular-nums">
                      {formatINR(activeSlide.fairPrice)}
                    </span>
                    <span className="font-mono text-xs line-through text-[#8D7D6E] tabular-nums">
                      {formatINR(activeSlide.oldPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-2 pt-2 border-t border-[#F0E6D2] text-[11px]">
                    <span className="font-semibold text-[#134739] tabular-nums">
                      +{formatINR(activeSlide.gain)} {kn ? 'ಹೆಚ್ಚು ಉಳಿತಾಯ' : 'kept direct'}
                    </span>
                    <span className="text-[#5D5044]">
                      {isBuyer ? (kn ? 'ನೋಡಿ →' : 'Shop →') : kn ? 'ಲೆಕ್ಕ ನೋಡಿ →' : 'Try it →'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Warm Deep-Forest Fair Price Promise (Simple 3-Number Comparison, Zero Slider Clutter) */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl shadow-md shadow-[#1E1711]/5 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 bg-[#134739] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E6B85C] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {kn ? 'ನ್ಯಾಯಯುತ ಬೆಲೆ ಭರವಸೆ' : 'Fair Price Promise'}
              </p>
              <h2 className="font-display text-3xl leading-tight">
                {kn ? 'ಮಧ್ಯವರ್ತಿ vs. ನೇರ ಕುಶಲಕರ್ಮಿ ಆದಾಯ' : 'See what stays in your workshop'}
              </h2>
              <p className="text-sm text-[#E5EDE9] leading-relaxed">
                {kn
                  ? 'ಒಂದು ಗೊಂಬೆ ತಯಾರಿಸಲು ಆಗುವ ನಿಜವಾದ ಖರ್ಚು, ಮಧ್ಯವರ್ತಿ ಕೊಡುವ ಹಣ ಮತ್ತು ನೇರ ಮಾರಾಟದಿಂದ ನಿಮಗೆ ಉಳಿಯುವ ಹೆಚ್ಚುವರಿ ಆದಾಯವನ್ನು ಹೋಲಿಸಿ.'
                  : 'Compare your real making cost, typical middleman payout, and fair direct price in plain rupees—no complex formulas.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(isBuyer ? 'marketplace' : 'pricing')}
              className="lacquer-sheen self-start inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#E6B85C] hover:bg-[#D5A548] text-[#1E1711] text-xs font-bold transition-colors cursor-pointer"
            >
              {isBuyer
                ? kn
                  ? 'ನ್ಯಾಯಯುತ ಬೆಲೆಯ ಗೊಂಬೆಗಳನ್ನು ನೋಡಿ'
                  : 'Browse Fair-Priced Toys'
                : kn
                  ? 'ನಿಮ್ಮ ಗೊಂಬೆಯ ಬೆಲೆ ಲೆಕ್ಕ ಹಾಕಿ'
                  : 'Calculate Your Own Toy'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 flex flex-col justify-center">
            <div className="flex flex-wrap gap-2">
              {FAIR_PRICE_EXAMPLES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setExampleIdx(idx)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    exampleIdx === idx
                      ? 'bg-[#1E1711] border-[#1E1711] text-white'
                      : 'bg-[#FAF4E8] border-[#E2D4BA] text-[#5D5044] hover:text-[#1E1711]'
                  }`}
                >
                  {kn ? item.labelKn : item.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#FAF4E8] border border-[#E2D4BA]">
                <p className="text-[11px] text-[#5D5044]">{kn ? 'ತಯಾರಿಕಾ ವೆಚ್ಚ' : 'Your Cost'}</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#1E1711] mt-1">
                  {formatINR(example.cost)}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#B33B22]/8 border border-[#B33B22]/25">
                <p className="text-[11px] text-[#B33B22] font-semibold">{kn ? 'ಮಧ್ಯವರ್ತಿ ಪಾವತಿ' : 'Middleman Pays'}</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#B33B22] mt-1">
                  {formatINR(example.middleman)}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#134739]/10 border border-[#134739]/25">
                <p className="text-[11px] text-[#134739] font-semibold">{kn ? 'ನೇರ ನ್ಯಾಯಯುತ ಬೆಲೆ' : 'Fair Direct Price'}</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#134739] mt-1">
                  {formatINR(example.direct)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1E1711] inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#134739]" />
                  {kn ? 'ನೇರ ಮಾರಾಟದಿಂದ ಹೆಚ್ಚುವರಿ ಉಳಿತಾಯ' : 'Extra kept directly per set'}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#134739]">+{formatINR(extraKept)}</span>
              </div>
              <div className="h-3 rounded-full bg-[#DFD2B8] overflow-hidden flex">
                <div className="h-full bg-[#B33B22] transition-all duration-500" style={{ width: `${middlemanPct}%` }} />
                <div className="h-full bg-[#134739] transition-all duration-500" style={{ width: `${100 - middlemanPct}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5D5044]">
                <span>{kn ? `ಮಧ್ಯವರ್ತಿ (~${middlemanPct}%)` : `Typical middleman (~${middlemanPct}%)`}</span>
                <span className="text-[#134739] font-semibold">{kn ? 'ನೇರ ಕುಶಲಕರ್ಮಿ ಪಾಲು' : 'Artisan value retained'}</span>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Featured Channapatna Crafts with Warm Card Lift */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#B33B22] mb-1">
              {kn ? 'ಸಂಗ್ರಹ' : 'The Collection'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#1E1711]">
              {kn ? 'ಆಯ್ದ ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆಗಳು' : 'Featured Channapatna Crafts'}
            </h2>
            <p className="text-sm text-[#5D5044] mt-1">
              {kn
                ? 'ನೈಸರ್ಗಿಕ ಅರಗು ಬಣ್ಣ, ಪಾರಂಪರಿಕ ಲೇಥ್ ಕೆಲಸ ಮತ್ತು QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನೊಂದಿಗೆ.'
                : 'Hand-turned Aale Mara wooden toys with natural lacquer pigments and transparent fair pricing.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="text-sm font-semibold text-[#B33B22] hover:underline whitespace-nowrap cursor-pointer"
          >
            {kn ? 'ಎಲ್ಲಾ ಗೊಂಬೆಗಳನ್ನು ನೋಡಿ →' : 'Explore All Toys →'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => {
            const artisan = artisans.find((a) => a.id === product.artisanId);
            const available = Math.max(0, product.stock - product.reservedStock);
            return (
              <article
                key={product.id}
                className="card-lift group bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="relative aspect-[4/3.6] bg-[#F0E6D2] overflow-hidden block cursor-pointer"
                >
                  <SafeImage
                    src={product.imageUrl}
                    alt={localizeText(lang, product.name, product.nameKn)}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
                <div className="p-4 flex flex-col flex-1 gap-1.5">
                  <p className="text-[11px] font-medium text-[#5D5044] truncate">
                    {localizeCategory(lang, product.category)}
                    {artisan ? ` · ${localizeText(lang, artisan.name, artisan.nameKn)}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left font-display text-lg text-[#1E1711] hover:text-[#B33B22] leading-snug cursor-pointer"
                  >
                    {localizeText(lang, product.name, product.nameKn)}
                  </button>
                  <div className="mt-auto pt-3 border-t border-[#F0E6D2] flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#134739] tabular-nums">
                      {formatINR(product.sellingPrice)}
                    </span>
                    <CartStepperButton
                      lang={lang}
                      quantity={getCartQty(product.id)}
                      maxStock={available}
                      productName={localizeText(lang, product.name, product.nameKn)}
                      size="sm"
                      onAdd={() => onAddToBag(product)}
                      onUpdateQty={(delta) => onUpdateCartQty(product, delta)}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Reveal>

      {/* Natural Botanical Dye Wheel (lathe-pulse!) & Four-Step Craft Journey */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#134739]">
            <Layers className="w-4 h-4 text-[#C27E14]" />
            {kn ? 'ನೈಸರ್ಗಿಕ ಅರಗು ಬಣ್ಣಗಳು' : 'Natural Botanical Dyes'}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#1E1711]">
            {kn ? 'ಸುರಕ್ಷಿತ ಸಸ್ಯಜನ್ಯ ಅರಗು' : 'Child-safe botanical lacquer'}
          </h2>
          <div className="flex items-center gap-5 pt-2">
            <div
              className="w-20 h-20 rounded-full shrink-0 border-4 border-[#FFFDF8] shadow-lg transition-colors duration-300 lathe-pulse"
              style={{ backgroundColor: activeDye.hex }}
            />
            <div>
              <p className="font-display text-xl text-[#1E1711]">
                {kn ? activeDye.labelKn : activeDye.label}
              </p>
              <p className="text-xs text-[#5D5044] mt-1 leading-relaxed">
                {kn ? activeDye.sourceKn : activeDye.source}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            {NATURAL_DYES.map((dye) => (
              <button
                key={dye.key}
                type="button"
                onClick={() => setActiveDye(dye)}
                aria-label={kn ? dye.labelKn : dye.label}
                className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                  activeDye.key === dye.key ? 'scale-110 border-[#1E1711] ring-2 ring-[#C27E14]/40' : 'border-white'
                }`}
                style={{ backgroundColor: dye.hex }}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B33B22]">
            <Compass className="w-4 h-4" />
            {kn ? 'ನಾಲ್ಕು ಹಂತಗಳ ಕರಕುಶಲ ಪಯಣ' : 'Four-Step Lathe Journey'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {CRAFT_STEPS.map((item, idx) => (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  activeStep === idx
                    ? 'bg-[#FAF2E0] border-[#C27E14] shadow-sm'
                    : 'bg-white border-[#E2D4BA] hover:bg-[#FAF4E8]'
                }`}
              >
                <span className="font-mono text-xs font-bold text-[#B33B22]">{item.step}</span>
                <p className="font-display text-lg text-[#1E1711] mt-1">
                  {kn ? item.titleKn : item.title}
                </p>
                <p className="text-xs text-[#5D5044] mt-1 leading-relaxed">
                  {kn ? item.detailKn : item.detail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      {/* Master Artisans */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl text-[#1E1711]">{t('featuredArtisansTitle')}</h2>
            <p className="text-sm text-[#5D5044] mt-1">{t('featuredArtisansSub')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('artisans')}
            className="text-sm font-semibold text-[#134739] hover:underline whitespace-nowrap cursor-pointer"
          >
            {kn ? 'ಎಲ್ಲಾ ಕುಶಲಕರ್ಮಿಗಳು →' : 'Meet All Artisans →'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredArtisans.map((a) => (
            <article key={a.id} className="card-lift bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F0E6D2] overflow-hidden">
                <SafeImage
                  src={a.photoUrl}
                  alt={localizeText(lang, a.name, a.nameKn)}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-5 flex flex-col flex-1">
                <p className="text-xs text-[#5D5044] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#134739]" />
                  {STATUS_LABELS[a.verificationStatus]?.[lang] ?? a.verificationStatus} · {a.location}
                </p>
                <h3 className="font-display text-xl text-[#1E1711] mt-1">{localizeText(lang, a.name, a.nameKn)}</h3>
                <p className="text-xs text-[#5D5044]">{localizeText(lang, a.workshopName, a.workshopNameKn)}</p>
                <button
                  type="button"
                  onClick={() => onSelectArtisan(a)}
                  className="mt-auto pt-4 text-xs font-bold text-[#134739] hover:underline text-left cursor-pointer"
                >
                  {t('viewStorefront')} →
                </button>
              </div>
            </article>
          ))}
        </div>
      </Reveal>

      {/* Craft Knowledge & Warm Sunlit Cooperative Desk (with animated Channapatna Pin) */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-[#1E1711] inline-flex items-center gap-2">
              <Landmark className="w-5 h-5 text-[#C27E14]" />
              {kn ? 'ಕರಕುಶಲ ಮಾರ್ಗದರ್ಶಿ' : 'Craft Knowledge'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('knowledge')}
              className="text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
            >
              {kn ? 'ಎಲ್ಲಾ ಲೇಖನಗಳು →' : 'Read Guides →'}
            </button>
          </div>
          <div className="divide-y divide-[#F0E6D2]">
            {featuredArticles.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onNavigate('knowledge')}
                className="w-full text-left py-3.5 flex items-start justify-between gap-3 group cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1E1711] group-hover:text-[#B33B22] transition-colors">
                    {localizeText(lang, art.title, art.titleKn)}
                  </p>
                  <p className="text-xs text-[#5D5044] mt-0.5 line-clamp-2">
                    {localizeText(lang, art.summary, art.summaryKn)}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#C27E14] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-gradient-to-br from-[#F6E6C2] to-[#FAF3E4] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <ChannapatnaPin />
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold text-[#B33B22] tabular-nums">
                12.6518° N, 77.2089° E
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#1E1711]">
                {kn ? 'ಚನ್ನಪಟ್ಟಣ ಸಹಕಾರಿ ಕೇಂದ್ರ' : 'Channapatna Cooperative Desk'}
              </h2>
            </div>
          </div>
          <p className="text-sm text-[#5D5044] leading-relaxed">
            {kn
              ? 'ಕುಶಲಕರ್ಮಿ ನೋಂದಣಿ, ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು, GI ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ಶಾಲಾ/ಕಾರ್ಪೊರೇಟ್ ಆರ್ಡರ್‌ಗಳಿಗೆ ಇಂದೇ ಸಂಪರ್ಕಿಸಿ.'
              : 'Artisan onboarding, government schemes, GI Passport assistance, educational toy kits, or bulk gifting orders.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="lacquer-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B33B22] hover:bg-[#96301A] text-white text-xs font-semibold cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              {kn ? 'ಸಂಪರ್ಕಿಸಿ' : 'Contact Us'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('schemes')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFFDF8] border border-[#D8C7A8] text-[#1E1711] text-xs font-semibold hover:bg-[#F0E6D2] cursor-pointer"
            >
              {kn ? 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು' : 'Artisan Schemes'}
            </button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
