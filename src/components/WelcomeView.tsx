import {
  ArrowRight,
  Calculator,
  Heart,
  Package,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  AppView,
  ArtisanProfile,
  CertificationRecord,
  Language,
  Order,
  Product,
  UserProfile,
} from '../types/domain';
import { localizeCategory, localizeText, STATUS_LABELS } from '../lib/i18n';
import { formatINR } from '../lib/format';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';

interface WelcomeViewProps {
  lang: Language;
  user: UserProfile;
  myArtisan: ArtisanProfile | null;
  myProducts: Product[];
  allProducts: Product[];
  artisans: ArtisanProfile[];
  orders: Order[];
  wishlistIds: Set<string>;
  certifications: CertificationRecord[];
  cartCount: number;
  workshopBatchCount: number;
  onNavigate: (view: AppView) => void;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product) => void;
  getCartQty?: (productId: string) => number;
  onUpdateCartQty?: (product: Product, delta: number) => void;
  onOpenTutorial?: () => void;
}

export function WelcomeView({
  lang,
  user,
  myArtisan,
  myProducts,
  allProducts,
  artisans,
  orders,
  wishlistIds,
  certifications,
  cartCount,
  workshopBatchCount,
  onNavigate,
  onSelectProduct,
  onAddToBag,
  getCartQty,
  onUpdateCartQty,
  onOpenTutorial,
}: WelcomeViewProps) {
  const firstName = user.displayName.split(' ')[0] || user.displayName;
  const kn = lang === 'kn';

  if (user.role === 'artisan') {
    const incomingRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const verificationLabel = myArtisan
      ? STATUS_LABELS[myArtisan.verificationStatus]?.[lang] ?? myArtisan.verificationStatus
      : kn
        ? 'ಸಲ್ಲಿಸಿಲ್ಲ'
        : 'Not set up yet';

    return (
      <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
        {/* Artisan Hero Greeting */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-[#DFD7C8] pb-10">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-semibold tracking-wide uppercase text-[#144D3D]">
              {kn ? 'ಕುಶಲಕರ್ಮಿ ಕಾರ್ಯಾಗಾರ · ಎಐ ನ್ಯಾಯಯುತ ಬೆಲೆ ಕೇಂದ್ರ' : 'Artisan Studio · AI Fair Pricing Hub'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[#1C1814] leading-tight">
              {kn ? `ಸ್ವಾಗತ, ${firstName}` : `Welcome back, ${firstName}`}
            </h1>
            <p className="text-base text-[#5E5348] max-w-2xl leading-relaxed">
              {myArtisan
                ? kn
                  ? `${localizeText(lang, myArtisan.workshopName, myArtisan.workshopNameKn)} ಸಿದ್ಧವಾಗಿದೆ. ಮೊದಲು ನ್ಯಾಯಯುತ ಬೆಲೆ ಪರಿಶೀಲಿಸಿ, ನಂತರ ನಿಮ್ಮ ಉತ್ಪನ್ನಗಳನ್ನು ಪ್ರಕಟಿಸಿ.`
                  : `${myArtisan.workshopName} is ready. Start by calculating fair unit costs and protecting your margin before quoting wholesale or retail buyers.`
                : kn
                  ? 'ನಿಮ್ಮ ಮರ, ಅರಗು ಮತ್ತು ಶ್ರಮದ ವೆಚ್ಚವನ್ನು ಸೇರಿಸಿ, ನ್ಯಾಯಯುತ ಬೆಲೆ ಲೆಕ್ಕಾಚಾರ ಮಾಡಿ ಮತ್ತು ಮೊದಲ ಗೊಂಬೆಯನ್ನು ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಪ್ರಕಟಿಸಿ.'
                  : 'Enter your timber, natural lacquer, and labour hours to verify a fair selling price before publishing with a QR Craft Passport.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('pricing')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#144D3D] text-white rounded-lg hover:bg-[#0E3A2E] transition-colors cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                {kn ? 'ಬೆಲೆ ಪ್ರಯೋಗಾಲಯ ತೆರೆಯಿರಿ' : 'Open Fair Pricing Lab'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FFFDF9] border border-[#DFD7C8] text-[#1C1814] rounded-lg hover:bg-[#EBE4D6] transition-colors cursor-pointer"
              >
                <Store className="w-4 h-4 text-[#144D3D]" />
                {kn ? 'ಕಾರ್ಯಾಗಾರ ನಿರ್ವಹಿಸಿ' : 'Manage Artisan Studio'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gombesaathi')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#C27E14]/12 border border-[#C27E14]/35 text-[#8C5B0B] rounded-lg hover:bg-[#C27E14]/20 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {kn ? 'ಗೊಂಬೆಸಾಥಿ ಬೆಲೆ ಸಲಹೆ' : 'Ask GombeSaathi'}
              </button>
              {onOpenTutorial && (
                <button
                  type="button"
                  onClick={onOpenTutorial}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FAF4E8] border border-[#E2D4BA] text-[#B33B22] rounded-lg hover:bg-[#F0E6D2] transition-colors cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  {kn ? '1-ನಿಮಿಷದ ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ' : 'Watch 1-Min Tutorial'}
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#FFFDF9] border border-[#DFD7C8] rounded-2xl p-6 space-y-4">
            <p className="text-xs font-semibold text-[#5E5348]">
              {kn ? 'ಇಂದಿನ ಕಾರ್ಯಾಗಾರ ಸ್ಥಿತಿ' : 'Workshop Snapshot'}
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {myProducts.length}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಉತ್ಪನ್ನಗಳು' : 'Active listings'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {orders.length}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಆರ್ಡರ್‌ಗಳು' : 'Orders'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {workshopBatchCount}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಬ್ಯಾಚ್ ದಾಖಲೆ' : 'Batch cost logs'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#134739]">
                  {formatINR(incomingRevenue)}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಆರ್ಡರ್ ಮೌಲ್ಯ' : 'Order value'}</p>
              </div>
            </div>
            <p className="text-xs text-[#5E5348] pt-3 border-t border-[#EBE4D6]">
              {kn ? 'ದೃಢೀಕರಣ ಸ್ಥಿತಿ: ' : 'Storefront status: '}
              <span className="font-semibold text-[#1C1814]">{verificationLabel}</span>
            </p>
          </div>
        </section>

        {/* 3-Step Fair Pricing Workflow */}
        <section className="rounded-2xl bg-gradient-to-br from-[#144D3D] to-[#0E3A2E] text-[#FFFDF9] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F2D194]">
                {kn ? 'ಮುಖ್ಯ ಕುಶಲಕರ್ಮಿ ಪ್ರಕ್ರಿಯೆ' : 'AI-Based Fair Pricing Workflow'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl">
                {kn ? 'ಮೂರು ಸರಳ ಹಂತಗಳಲ್ಲಿ ನಿಮ್ಮ ನ್ಯಾಯಯುತ ಲಾಭವನ್ನು ರಕ್ಷಿಸಿ' : 'Three simple steps to fair craft pricing'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="px-4 py-2 text-xs font-semibold bg-[#B87A14] text-white rounded-lg hover:bg-[#9F6A0E] whitespace-nowrap cursor-pointer"
            >
              {kn ? 'ಈಗ ಬೆಲೆ ಲೆಕ್ಕ ಹಾಕಿ →' : 'Calculate a fair price →'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="bg-white/10 rounded-xl p-4 space-y-1.5">
              <span className="font-mono text-xs text-[#F2D194]">STEP 01</span>
              <h3 className="font-display text-lg">{kn ? 'ಬ್ಯಾಚ್ ವೆಚ್ಚ ದಾಖಲಿಸಿ' : 'Log Batch Costs'}</h3>
              <p className="text-xs text-[#EAE4D8]/85 leading-relaxed">
                {kn
                  ? 'ಮರ, ನೈಸರ್ಗಿಕ ಅರಗು, ಶ್ರಮದ ಗಂಟೆಗಳು, ಪ್ಯಾಕೇಜಿಂಗ್ ಮತ್ತು ವ್ಯರ್ಥದ ಪ್ರಮಾಣವನ್ನು ಖಾಸಗಿಯಾಗಿ ದಾಖಲಿಸಿ.'
                  : 'Privately record seasoned wood, lacquer, labour hours, packaging, and turning wastage per batch.'}
              </p>
            </div>
            <div className="bg-white/10 rounded-xl p-4 space-y-1.5">
              <span className="font-mono text-xs text-[#F2D194]">STEP 02</span>
              <h3 className="font-display text-lg">{kn ? 'ನ್ಯಾಯಯುತ ಬೆಲೆ ಮತ್ತು ಮಾರ್ಜಿನ್' : 'Check Fair Price & Margin'}</h3>
              <p className="text-xs text-[#EAE4D8]/85 leading-relaxed">
                {kn
                  ? 'ಸಗಟು ಮತ್ತು ಚಿಲ್ಲರೆ ಬೆಲೆಗಳ ಮಾರ್ಜಿನ್ ಅನ್ನು ಮಾರುಕಟ್ಟೆ ದರದೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ.'
                  : 'Compare wholesale and direct retail prices against live market benchmarks and break-even units.'}
              </p>
            </div>
            <div className="bg-white/10 rounded-xl p-4 space-y-1.5">
              <span className="font-mono text-xs text-[#F2D194]">STEP 03</span>
              <h3 className="font-display text-lg">{kn ? 'ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಪ್ರಕಟಿಸಿ' : 'Publish w/ QR Passport'}</h3>
              <p className="text-xs text-[#EAE4D8]/85 leading-relaxed">
                {kn
                  ? 'ದೃಢೀಕೃತ ಬೆಲೆಯೊಂದಿಗೆ ಗೊಂಬೆಯನ್ನು ಮಾರುಕಟ್ಟೆಗೆ ಸೇರಿಸಿ; ನಿಮ್ಮ ಖಾಸಗಿ ವೆಚ್ಚಗಳು ರಹಸ್ಯವಾಗಿಯೇ ಉಳಿಯುತ್ತವೆ.'
                  : 'List at your approved fair price while keeping your workshop production costs strictly private.'}
              </p>
            </div>
          </div>
        </section>

        {/* Artisan Next Steps */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl text-[#1C1814]">
            {kn ? 'ತ್ವರಿತ ಕಾರ್ಯಾಗಾರ ಸಾಧನಗಳು' : 'Quick Studio Actions'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() => onNavigate('market')}
              className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#144D3D]/55 transition-colors cursor-pointer space-y-2.5"
            >
              <span className="w-9 h-9 rounded-lg bg-[#144D3D]/10 text-[#144D3D] inline-flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </span>
              <h3 className="font-display text-lg text-[#1C1814]">
                {kn ? 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಹೋಲಿಕೆ' : 'Market Intelligence'}
              </h3>
              <p className="text-xs text-[#5E5348] leading-relaxed">
                {kn
                  ? 'ಚನ್ನಪಟ್ಟಣ, ಬೆಂಗಳೂರು ಮತ್ತು ರಫ್ತು ಬೆಲೆಗಳನ್ನು ಹೋಲಿಸಿ ನಿಮ್ಮ ಬೆಲೆಯನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.'
                  : 'Compare wholesale and retail benchmarks before quoting bulk orders.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('certifications')}
              className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#B87A14]/60 transition-colors cursor-pointer space-y-2.5"
            >
              <span className="w-9 h-9 rounded-lg bg-[#B87A14]/12 text-[#8C5B0B] inline-flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <h3 className="font-display text-lg text-[#1C1814]">
                {kn ? 'ದೃಢೀಕರಣ ಮತ್ತು ಜಿಐ ದಾಖಲೆ' : 'Authenticity & GI Docs'}
              </h3>
              <p className="text-xs text-[#5E5348] leading-relaxed">
                {kn
                  ? 'ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರಮಾಣಪತ್ರಗಳು ಮತ್ತು ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
                  : 'Organise workshop documentation and track verification status.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('gombesaathi')}
              className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#B34229]/50 transition-colors cursor-pointer space-y-2.5"
            >
              <span className="w-9 h-9 rounded-lg bg-[#B34229]/10 text-[#B34229] inline-flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <h3 className="font-display text-lg text-[#1C1814]">
                {kn ? 'ಗೊಂಬೆಸಾಥಿ ಸಹಾಯಕ' : 'Ask GombeSaathi'}
              </h3>
              <p className="text-xs text-[#5E5348] leading-relaxed">
                {kn
                  ? 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಬೆಲೆ, ಮಾರ್ಜಿನ್ ಮತ್ತು ಮರದ ವೆಚ್ಚದ ಬಗ್ಗೆ ಕೇಳಿ.'
                  : 'Ask quick questions about markups, wood cost spikes, and artisan schemes.'}
              </p>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (user.role === 'admin') {
    const pendingCerts = certifications.filter(
      (c) => c.status === 'submitted' || c.status === 'under_review',
    ).length;

    return (
      <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-[#DFD7C8] pb-10">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-semibold tracking-wide uppercase text-[#8C5B0B]">
              {kn ? 'ಆಡಳಿತಾಧಿಕಾರಿ ವಿಭಾಗ · ವೈಯಕ್ತಿಕ ಸ್ವಾಗತ' : 'Platform Administrator · Oversight Hub'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[#1C1814] leading-tight">
              {kn ? `ಸ್ವಾಗತ, ${firstName}` : `Welcome, ${firstName}`}
            </h1>
            <p className="text-base text-[#5E5348] max-w-2xl leading-relaxed">
              {kn
                ? 'ಕುಶಲಕರ್ಮಿಗಳ ದಾಖಲೆಗಳು, ಉತ್ಪನ್ನಗಳ ಗುಣಮಟ್ಟ, ಮಾರುಕಟ್ಟೆ ಅವಲೋಕನಗಳು ಮತ್ತು ವೇದಿಕೆ ಚಟುವಟಿಕೆಯನ್ನು ಇಲ್ಲಿಂದ ಪರಿಶೀಲಿಸಿ.'
                : 'Review artisan verification submissions, confirm field market observations, moderate marketplace listings, and monitor audit activity.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#144D3D] text-white rounded-lg hover:bg-[#0E3A2E] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {kn ? 'ಆಡಳಿತ ವಿಭಾಗ ತೆರೆಯಿರಿ' : 'Open Admin Console'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('marketplace')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FFFDF9] border border-[#DFD7C8] text-[#1C1814] rounded-lg hover:bg-[#EBE4D6] transition-colors cursor-pointer"
              >
                {kn ? 'ಮಾರುಕಟ್ಟೆ ಪರಿಶೀಲಿಸಿ' : 'Inspect Marketplace'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#FFFDF9] border border-[#DFD7C8] rounded-2xl p-6 space-y-4">
            <p className="text-xs font-semibold text-[#5E5348]">
              {kn ? 'ವೇದಿಕೆ ಸಾರಾಂಶ' : 'Platform Overview'}
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#8C5B0B]">
                  {pendingCerts}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಬಾಕಿ ಪರಿಶೀಲನೆ' : 'Pending reviews'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {artisans.length}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಕುಶಲಕರ್ಮಿಗಳು' : 'Artisans'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {allProducts.length}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಉತ್ಪನ್ನಗಳು' : 'Listings'}</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                  {certifications.length}
                </p>
                <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ದಾಖಲೆಗಳು' : 'Documents'}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('market')}
            className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#144D3D]/55 transition-colors cursor-pointer space-y-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#144D3D]/10 text-[#144D3D] inline-flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </span>
            <h3 className="font-display text-lg text-[#1C1814]">
              {kn ? 'ಮಾರುಕಟ್ಟೆ ಅವಲೋಕನಗಳು' : 'Market Observations'}
            </h3>
            <p className="text-xs text-[#5E5348] leading-relaxed">
              {kn ? 'ಬೆಲೆ ದಾಖಲೆಗಳನ್ನು ದೃಢೀಕರಿಸಿ.' : 'Verify submitted retail and wholesale observations.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('artisans')}
            className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#144D3D]/55 transition-colors cursor-pointer space-y-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#B87A14]/12 text-[#8C5B0B] inline-flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <h3 className="font-display text-lg text-[#1C1814]">
              {kn ? 'ಕುಶಲಕರ್ಮಿಗಳ ಪಟ್ಟಿ' : 'Artisan Directory'}
            </h3>
            <p className="text-xs text-[#5E5348] leading-relaxed">
              {kn ? 'ನೋಂದಾಯಿತ ಕಾರ್ಯಾಗಾರಗಳನ್ನು ವೀಕ್ಷಿಸಿ.' : 'Browse all artisan storefronts and claim statuses.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('knowledge')}
            className="text-left bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 hover:border-[#144D3D]/55 transition-colors cursor-pointer space-y-2.5"
          >
            <span className="w-9 h-9 rounded-lg bg-[#B34229]/10 text-[#B34229] inline-flex items-center justify-center">
              <Package className="w-5 h-5" />
            </span>
            <h3 className="font-display text-lg text-[#1C1814]">
              {kn ? 'ಜ್ಞಾನ ಕೇಂದ್ರ' : 'Knowledge Hub'}
            </h3>
            <p className="text-xs text-[#5E5348] leading-relaxed">
              {kn ? 'ಕರಕುಶಲ ಲೇಖನಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Review craft encyclopedia articles and heritage notes.'}
            </p>
          </button>
        </section>
      </div>
    );
  }

  // Buyer / Customer Welcome View
  const savedProducts = allProducts.filter((p) => wishlistIds.has(p.id)).slice(0, 4);
  const displayPicks = savedProducts.length > 0 ? savedProducts : allProducts.slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-[#DFD7C8] pb-10">
        <div className="lg:col-span-8 space-y-4">
          <p className="text-xs font-semibold tracking-wide uppercase text-[#144D3D]">
            {kn ? 'ಗೊಂಬೆಸತ್ಯ · ಗ್ರಾಹಕರ ವೈಯಕ್ತಿಕ ಸ್ವಾಗತ' : 'Buyer Home · Welcome to GombeSatya'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[#1C1814] leading-tight">
            {kn ? `ಸ್ವಾಗತ, ${firstName}` : `Welcome back, ${firstName}`}
          </h1>
          <p className="text-base text-[#5E5348] max-w-2xl leading-relaxed">
            {kn
              ? 'ನೈಸರ್ಗಿಕ ಬಣ್ಣದ ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ, ಕುಶಲಕರ್ಮಿಗಳ ಕಥೆಗಳನ್ನು ತಿಳಿಯಿರಿ ಮತ್ತು ನಿಮ್ಮ ಆರ್ಡರ್‌ಗಳು ಹಾಗೂ ಇಷ್ಟದ ಪಟ್ಟಿಯನ್ನು ಇಲ್ಲಿಂದಲೇ ನೋಡಿ.'
              : `Handcrafted Aale Mara toys straight from Channapatna workshops${user.city ? `, delivered to ${user.city}` : ''}. Track your orders, revisit saved favourites, and explore every piece’s Craft Passport.`}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#144D3D] text-white rounded-lg hover:bg-[#0E3A2E] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {kn ? 'ಗೊಂಬೆಗಳನ್ನು ನೋಡಿ' : 'Explore Marketplace'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FFFDF9] border border-[#DFD7C8] text-[#1C1814] rounded-lg hover:bg-[#EBE4D6] transition-colors cursor-pointer"
            >
              <Package className="w-4 h-4 text-[#144D3D]" />
              {kn ? 'ನನ್ನ ಆರ್ಡರ್‌ಗಳು ಮತ್ತು ಖಾತೆ' : 'My Orders & Favourites'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#FFFDF9] border border-[#DFD7C8] rounded-2xl p-6 space-y-4">
          <p className="text-xs font-semibold text-[#5E5348]">
            {kn ? 'ನಿಮ್ಮ ಖಾತೆಯ ಸಾರಾಂಶ' : 'Your Account Summary'}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                {orders.length}
              </p>
              <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಆರ್ಡರ್‌ಗಳು' : 'Orders placed'}</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                {wishlistIds.size}
              </p>
              <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Saved favourites'}</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                {cartCount}
              </p>
              <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಚೀಲದಲ್ಲಿ' : 'Items in bag'}</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814]">
                {artisans.length}
              </p>
              <p className="text-xs text-[#5E5348] mt-0.5">{kn ? 'ಕುಶಲಕರ್ಮಿಗಳು' : 'Workshops'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Buyer Curated Picks or Saved Favourites */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl text-[#1C1814] flex items-center gap-2">
              {savedProducts.length > 0 && <Heart className="w-5 h-5 text-[#B34229] fill-[#B34229]" />}
              {savedProducts.length > 0
                ? kn
                  ? 'ನೀವು ಉಳಿಸಿದ ಗೊಂಬೆಗಳು'
                  : 'Your Saved Favourites'
                : kn
                  ? 'ನಿಮಗಾಗಿ ಆಯ್ದ ಗೊಂಬೆಗಳು'
                  : 'Picked For You'}
            </h2>
            <p className="text-xs text-[#5E5348] mt-1">
              {savedProducts.length > 0
                ? kn
                  ? 'ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಸಲಾಗಿದೆ.'
                  : 'Saved safely to your account so you can revisit them anytime.'
                : kn
                  ? 'ನೇರವಾಗಿ ಚನ್ನಪಟ್ಟಣದ ಕುಶಲಕರ್ಮಿಗಳಿಂದ ತಯಾರಾದವು.'
                  : 'Hand-turned in Channapatna with natural vegetable lacquer.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="text-xs font-semibold text-[#144D3D] hover:underline whitespace-nowrap cursor-pointer"
          >
            {kn ? 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ →' : 'View all →'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayPicks.map((p) => {
            const available = Math.max(0, p.stock - p.reservedStock);
            return (
              <article
                key={p.id}
                className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(p)}
                  className="aspect-[4/3] bg-[#EBE4D6] overflow-hidden cursor-pointer block w-full"
                >
                  <SafeImage
                    src={p.imageUrl}
                    alt={localizeText(lang, p.name, p.nameKn)}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
                <div className="p-4 flex flex-col flex-1 gap-2">
                  <p className="text-[11px] text-[#5A4E42]">{localizeCategory(lang, p.category)}</p>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(p)}
                    className="font-display text-base text-[#1B1612] text-left hover:text-[#134739] cursor-pointer line-clamp-1"
                  >
                    {localizeText(lang, p.name, p.nameKn)}
                  </button>
                  <p className={`text-[11px] font-medium ${available === 0 ? 'text-[#A93F28]' : available <= 3 ? 'text-[#B57612]' : 'text-[#134739]'}`}>
                    {available === 0 ? (kn ? 'ದಾಸ್ತಾನಿಲ್ಲ' : 'Out of stock') : `${available} ${kn ? 'ಲಭ್ಯವಿವೆ' : 'in stock'}`}
                  </p>
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#1B1612]">
                      {formatINR(p.sellingPrice)}
                    </span>
                    {getCartQty && onUpdateCartQty ? (
                      <CartStepperButton
                        lang={lang}
                        quantity={getCartQty(p.id)}
                        maxStock={available}
                        productName={localizeText(lang, p.name, p.nameKn)}
                        size="sm"
                        onAdd={() => onAddToBag(p)}
                        onUpdateQty={(delta) => onUpdateCartQty(p, delta)}
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={available === 0}
                        onClick={() => onAddToBag(p)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {available === 0 ? (kn ? 'ಖಾಲಿಯಾಗಿದೆ' : 'Sold Out') : kn ? 'ಸೇರಿಸಿ' : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
