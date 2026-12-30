import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  Download,
  Loader2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { Language, MarketObservation, PricingScenario, UserProfile } from '../types/domain';
import { calculateFairPricing, type PricingInputs } from '../lib/pricing';
import { formatINR } from '../lib/format';
import { localizeCategory, STATUS_LABELS, useT } from '../lib/i18n';
import { speakText, stopSpeaking } from '../lib/accessibility';
import { IMAGES } from '../data/seedCatalog';
import { SafeImage } from './SafeImage';

interface PricingLabViewProps {
  lang: Language;
  user: UserProfile | null;
  scenarios: PricingScenario[];
  observations: MarketObservation[];
  inputs: PricingInputs;
  onChangeInputs: (next: PricingInputs) => void;
  onSaveScenario: (title: string, inputs: PricingInputs) => Promise<void>;
  onDeleteScenario: (scenarioId: string) => Promise<void>;
  onApplyFairPriceToProduct?: (fairPrice: number) => void;
  onOpenAuth: () => void;
}

interface AiAnalysisResult {
  headline: string;
  summary: string;
  marginHealth: 'underpriced' | 'balanced' | 'premium' | 'high_risk';
  recommendedAction: string;
  negotiationTip: string;
  suggestedDirectRetail: number;
  riskFlags: string[];
}

const DEFAULT_INPUTS: PricingInputs = {
  woodCost: 2200,
  lacquerCost: 950,
  labourHours: 18,
  labourRate: 180,
  finishingCost: 350,
  packagingCost: 420,
  transportCost: 280,
  overheadCost: 450,
  wastagePct: 8,
  quantity: 10,
  desiredMarkupPct: 65,
  sellingPriceOverride: undefined,
};

const CATEGORY_PRESETS: Array<{
  category: string;
  imageUrl?: string;
  isCustom?: boolean;
  inputs?: PricingInputs;
}> = [
  {
    category: 'Nesting Dolls',
    imageUrl: IMAGES.nestingDolls,
    inputs: DEFAULT_INPUTS,
  },
  {
    category: 'Spinning Tops & Miniatures',
    imageUrl: IMAGES.spinningTops,
    inputs: {
      woodCost: 750,
      lacquerCost: 520,
      labourHours: 8,
      labourRate: 170,
      finishingCost: 180,
      packagingCost: 260,
      transportCost: 180,
      overheadCost: 220,
      wastagePct: 6,
      quantity: 20,
      desiredMarkupPct: 72,
    },
  },
  {
    category: 'Ride-On & Rockers',
    imageUrl: IMAGES.rockingHorse,
    inputs: {
      woodCost: 4600,
      lacquerCost: 1400,
      labourHours: 28,
      labourRate: 195,
      finishingCost: 650,
      packagingCost: 850,
      transportCost: 600,
      overheadCost: 750,
      wastagePct: 10,
      quantity: 5,
      desiredMarkupPct: 60,
    },
  },
  {
    category: 'Pull-Along Toys',
    imageUrl: IMAGES.woodenTrain,
    inputs: {
      woodCost: 1850,
      lacquerCost: 720,
      labourHours: 14,
      labourRate: 180,
      finishingCost: 300,
      packagingCost: 340,
      transportCost: 240,
      overheadCost: 350,
      wastagePct: 7,
      quantity: 12,
      desiredMarkupPct: 68,
    },
  },
  {
    category: 'Learning Toys',
    imageUrl: IMAGES.abacusLearning,
    inputs: {
      woodCost: 1600,
      lacquerCost: 680,
      labourHours: 12,
      labourRate: 180,
      finishingCost: 280,
      packagingCost: 380,
      transportCost: 210,
      overheadCost: 310,
      wastagePct: 6,
      quantity: 10,
      desiredMarkupPct: 65,
    },
  },
  {
    category: 'Baby & Sensory',
    imageUrl: IMAGES.maracaRattle,
    inputs: {
      woodCost: 950,
      lacquerCost: 580,
      labourHours: 10,
      labourRate: 175,
      finishingCost: 240,
      packagingCost: 300,
      transportCost: 180,
      overheadCost: 250,
      wastagePct: 6,
      quantity: 16,
      desiredMarkupPct: 70,
    },
  },
  {
    category: 'Home Decor',
    imageUrl: IMAGES.elephantPair,
    inputs: {
      woodCost: 2400,
      lacquerCost: 850,
      labourHours: 16,
      labourRate: 190,
      finishingCost: 420,
      packagingCost: 520,
      transportCost: 340,
      overheadCost: 480,
      wastagePct: 8,
      quantity: 8,
      desiredMarkupPct: 68,
    },
  },
  {
    category: 'Others',
    isCustom: true,
  },
];

const BAR_COLORS = ['#134739', '#2B6E5B', '#B57612', '#9A3F28', '#5E4234', '#667565', '#8C7A6B', '#4A413A'];

export function PricingLabView({
  lang,
  user,
  scenarios,
  observations,
  inputs,
  onChangeInputs,
  onSaveScenario,
  onDeleteScenario,
  onApplyFairPriceToProduct,
  onOpenAuth,
}: PricingLabViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';

  // Simple Mode is default so artisans never hit a wall of technical fields
  const [mode, setMode] = useState<'simple' | 'detailed'>('simple');
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [compareCategory, setCompareCategory] = useState('Nesting Dolls');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiAnalysisResult | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const calc = useMemo(() => calculateFairPricing(inputs), [inputs]);

  const matchingObservations = useMemo(
    () => observations.filter((o) => o.category === compareCategory),
    [observations, compareCategory],
  );

  const avgRetailObserved = useMemo(() => {
    const retail = matchingObservations.filter((o) => o.priceType === 'retail');
    if (retail.length === 0) return null;
    return retail.reduce((s, r) => s + r.observedPrice, 0) / retail.length;
  }, [matchingObservations]);

  const avgWholesaleObserved = useMemo(() => {
    const ws = matchingObservations.filter((o) => o.priceType === 'wholesale');
    if (ws.length === 0) return null;
    return ws.reduce((s, r) => s + r.observedPrice, 0) / ws.length;
  }, [matchingObservations]);

  const comparisonChartData = useMemo(
    () => [
      { label: kn ? 'ಘಟಕ ವೆಚ್ಚ' : 'Unit Cost', value: calc.unitCost, color: '#5E4234' },
      { label: kn ? 'ಮಧ್ಯವರ್ತಿ' : 'Middleman', value: calc.middlemanArtisanPayout, color: '#9A3F28' },
      { label: kn ? 'ಸಗಟು ಬೆಲೆ' : 'Wholesale', value: calc.wholesalePrice, color: '#B57612' },
      { label: kn ? 'ನೇರ ಚಿಲ್ಲರೆ' : 'Direct Retail', value: calc.recommendedRetailPrice, color: '#134739' },
    ],
    [calc, kn],
  );

  const setNum = (field: keyof PricingInputs, raw: string) => {
    if (field === 'sellingPriceOverride') {
      const val = raw.trim() === '' ? undefined : Math.max(0, Number(raw));
      onChangeInputs({ ...inputs, sellingPriceOverride: Number.isFinite(val as number) ? val : undefined });
      return;
    }
    const parsed = Math.max(0, Number(raw) || 0);
    onChangeInputs({ ...inputs, [field]: field === 'quantity' ? Math.max(1, Math.round(parsed)) : parsed });
  };

  // Grouped helpers for Simple Mode (4 everyday questions)
  const totalMaterials = Math.round(inputs.woodCost + inputs.lacquerCost);
  const totalOtherCosts = Math.round(
    inputs.finishingCost + inputs.packagingCost + inputs.transportCost + inputs.overheadCost,
  );

  const setMaterialsTotal = (raw: string) => {
    const total = Math.max(0, Number(raw) || 0);
    onChangeInputs({
      ...inputs,
      woodCost: Math.round(total * 0.7),
      lacquerCost: Math.round(total * 0.3),
      sellingPriceOverride: undefined,
    });
  };

  const setOtherCostsTotal = (raw: string) => {
    const total = Math.max(0, Number(raw) || 0);
    onChangeInputs({
      ...inputs,
      finishingCost: Math.round(total * 0.25),
      packagingCost: Math.round(total * 0.3),
      transportCost: Math.round(total * 0.2),
      overheadCost: Math.round(total * 0.25),
      sellingPriceOverride: undefined,
    });
  };

  const applyShock = (pct: number) => {
    const mult = 1 + pct / 100;
    onChangeInputs({
      ...inputs,
      woodCost: Math.round(inputs.woodCost * mult * 100) / 100,
      lacquerCost: Math.round(inputs.lacquerCost * mult * 100) / 100,
      sellingPriceOverride: undefined,
    });
  };

  const handleAiAnalyze = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const res = await fetch('/api/pricing/ai-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs,
          category: compareCategory,
          lang,
          benchmarkRetailAvg: avgRetailObserved,
          benchmarkWholesaleAvg: avgWholesaleObserved,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not reach AI pricing advisor.');
      }
      setAiResult(data.analysis as AiAnalysisResult);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run AI pricing analysis right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleReadSummary = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const summary = kn
      ? `ಒಂದು ಗೊಂಬೆಯ ತಯಾರಿಕಾ ವೆಚ್ಚ ${formatINR(calc.unitCost)}. ನ್ಯಾಯಯುತ ನೇರ ಮಾರಾಟ ಬೆಲೆ ${formatINR(calc.recommendedRetailPrice)}. ಮಧ್ಯವರ್ತಿಗಿಂತ ನಿಮಗೆ ${formatINR(calc.directEarningsGainPerUnit)} ಹೆಚ್ಚುವರಿ ಲಾಭ ಉಳಿಯುತ್ತದೆ.`
      : `One toy costs you ${formatINR(calc.unitCost)} to make. A fair direct selling price is ${formatINR(calc.recommendedRetailPrice)}. Selling directly keeps ${formatINR(calc.directEarningsGainPerUnit)} extra per toy compared to a typical middleman payout.`;
    speakText(summary, lang, () => setIsSpeaking(false));
    setIsSpeaking(true);
  };

  const handleSave = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const title = scenarioTitle.trim() || `${localizeCategory(lang, compareCategory)} · Batch ${inputs.quantity}`;
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveScenario(title, inputs);
      setScenarioTitle('');
      setFeedback(kn ? 'ಸನ್ನಿವೇಶ ಉಳಿಸಲಾಗಿದೆ.' : 'Saved to your pricing history.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save scenario.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Category', compareCategory],
      ['Batch Quantity', String(inputs.quantity)],
      ['Total Production Cost (INR)', calc.totalProductionCost.toFixed(2)],
      ['Unit Cost (INR)', calc.unitCost.toFixed(2)],
      ['Wholesale Price (INR)', calc.wholesalePrice.toFixed(2)],
      ['Retail Price (INR)', calc.recommendedRetailPrice.toFixed(2)],
      ['Middleman Payout Estimate (INR)', calc.middlemanArtisanPayout.toFixed(2)],
      ['Extra Direct Gain Per Unit (INR)', calc.directEarningsGainPerUnit.toFixed(2)],
      ['Retail Gross Margin (%)', calc.retailGrossMarginPct.toFixed(2)],
      ['Break-Even Units at Retail', String(calc.breakEvenUnitsAtRetail)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gombesatya-pricing-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const restoreScenario = (s: PricingScenario) => {
    onChangeInputs({
      woodCost: s.woodCost ?? 0,
      lacquerCost: s.lacquerCost ?? 0,
      labourHours: s.labourHours ?? 0,
      labourRate: s.labourRate ?? 0,
      finishingCost: s.finishingCost ?? 0,
      packagingCost: s.packagingCost ?? 0,
      transportCost: s.transportCost ?? 0,
      overheadCost: s.overheadCost ?? 0,
      wastagePct: s.wastagePct ?? 0,
      quantity: s.quantity,
      desiredMarkupPct: s.desiredMarkupPct ?? 65,
      sellingPriceOverride: s.sellingPrice,
    });
  };

  const inputFields: Array<{ key: keyof PricingInputs; label: string; hint: string; step?: string }> = [
    { key: 'woodCost', label: t('woodCost'), hint: kn ? 'ಒಟ್ಟು ಬ್ಯಾಚ್‌ಗೆ ಆಲೆ ಮರದ ವೆಚ್ಚ.' : 'Total seasoned Aale Mara timber cost.' },
    { key: 'lacquerCost', label: t('lacquerCost'), hint: kn ? 'ಅರಗು ಕಡ್ಡಿ ಮತ್ತು ನೈಸರ್ಗಿಕ ಬಣ್ಣದ ವೆಚ್ಚ.' : 'Lac sticks, turmeric, indigo & botanical dyes.' },
    { key: 'labourHours', label: t('labourHours'), hint: kn ? 'ಕೆತ್ತನೆ, ಬಣ್ಣ ಮತ್ತು ಜೋಡಣೆ ಗಂಟೆಗಳು.' : 'Combined turning, lacquering & assembly hours.', step: '0.5' },
    { key: 'labourRate', label: t('labourRate'), hint: kn ? 'ಕುಶಲಕರ್ಮಿಯ ನ್ಯಾಯಯುತ ಗಂಟೆ ಕೂಲಿ.' : 'Fair hourly wage for skilled artisan work.' },
    { key: 'finishingCost', label: t('finishingCost'), hint: kn ? 'ಪಾಲಿಶ್, ಕೇದಗೆ ಎಲೆ ಮತ್ತು ದಾರಗಳು.' : 'Sanding, kewra leaf buffing & fittings.' },
    { key: 'packagingCost', label: t('packagingCost'), hint: kn ? 'ಬಾಕ್ಸ್, ಚೀಲ ಮತ್ತು QR ಪಾಸ್‌ಪೋರ್ಟ್ ಕಾರ್ಡ್.' : 'Boxes, pouches & QR Craft Passport cards.' },
    { key: 'transportCost', label: t('transportCost'), hint: kn ? 'ಸಾಮಗ್ರಿ ಸಾಗಣೆ ಮತ್ತು ವಿತರಣೆ.' : 'Timber pickup & dispatch freight.' },
    { key: 'overheadCost', label: t('overheadCost'), hint: kn ? 'ವಿದ್ಯುತ್, ಲೇಥ್ ನಿರ್ವಹಣೆ ಮತ್ತು ಬಾಡಿಗೆ.' : 'Electricity, lathe upkeep & workshop share.' },
    { key: 'wastagePct', label: t('wastagePct'), hint: kn ? 'ಬಿರುಕು/ವ್ಯರ್ಥದ ಅಂದಾಜು (5–12%).' : 'Cracks or turning loss buffer (5–12%).', step: '1' },
    { key: 'quantity', label: t('quantity'), hint: kn ? 'ಈ ಬ್ಯಾಚ್‌ನಲ್ಲಿ ತಯಾರಾದ ಒಟ್ಟು ಘಟಕಗಳು.' : 'Total finished units in this batch.', step: '1' },
  ];

  const healthLabel: Record<AiAnalysisResult['marginHealth'], string> = {
    underpriced: kn ? 'ಕಡಿಮೆ ಬೆಲೆ ಎಚ್ಚರಿಕೆ' : 'Underpriced',
    balanced: kn ? 'ಸಮತೋಲಿತ ನ್ಯಾಯಯುತ ಬೆಲೆ' : 'Balanced Fair Price',
    premium: kn ? 'ಪ್ರೀಮಿಯಂ ಮೌಲ್ಯ' : 'Premium Margin',
    high_risk: kn ? 'ನಷ್ಟದ ಅಪಾಯ' : 'High Risk',
  };

  const middlemanPct =
    calc.recommendedRetailPrice > 0
      ? Math.min(95, Math.max(10, Math.round((calc.middlemanArtisanPayout / calc.recommendedRetailPrice) * 100)))
      : 48;

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Calm Header + Simple / Detailed Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#E3DACB] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#62574C]">
            {kn ? 'ಬೆಲೆ ಲೆಕ್ಕಾಚಾರ' : 'Fair Price Calculator'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1E1A16]">
            {mode === 'simple'
              ? kn
                ? 'ನಿಮ್ಮ ಗೊಂಬೆಯ ನ್ಯಾಯಯುತ ಬೆಲೆ ತಿಳಿಯಿರಿ'
                : 'Find the fair price for your toy'
              : t('fairPricingTitle')}
          </h1>
          <p className="text-sm text-[#62574C] max-w-xl leading-relaxed">
            {mode === 'simple'
              ? kn
                ? 'ಕೇವಲ 4 ಸರಳ ಅಂಕಿಗಳನ್ನು ನಮೂದಿಸಿ — ನೀವು ಖರ್ಚು ಮಾಡಿದ ಮೊತ್ತ ಮತ್ತು ಮಾರಾಟ ಮಾಡಬೇಕಾದ ನ್ಯಾಯಯುತ ಬೆಲೆ ತಕ್ಷಣ ಕಾಣಿಸುತ್ತದೆ.'
                : 'Enter four simple numbers for your batch to see what each toy really costs and what to charge directly.'
              : t('fairPricingSub')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Mode Segmented Switch */}
          <div className="flex items-center gap-1 p-1 bg-[#F1ECE3] rounded-lg" role="tablist" aria-label={kn ? 'ಲೆಕ್ಕಾಚಾರದ ವಿಧಾನ' : 'Calculator mode'}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'simple'}
              onClick={() => setMode('simple')}
              className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'simple' ? 'bg-[#FFFDF9] text-[#1E1A16] shadow-xs' : 'text-[#62574C] hover:text-[#1E1A16]'
              }`}
            >
              {kn ? 'ಸರಳ ವಿಧಾನ' : 'Simple Mode'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'detailed'}
              onClick={() => setMode('detailed')}
              className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'detailed' ? 'bg-[#FFFDF9] text-[#1E1A16] shadow-xs' : 'text-[#62574C] hover:text-[#1E1A16]'
              }`}
            >
              {kn ? 'ವಿವರವಾದ ವಿಧಾನ' : 'Detailed Mode'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleReadSummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FFFDF9] border border-[#E3DACB] text-[#1E1A16] rounded-lg hover:bg-[#F1ECE3] cursor-pointer min-h-[38px]"
          >
            {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-[#9A3F28]" /> : <Volume2 className="w-3.5 h-3.5 text-[#134739]" />}
            {isSpeaking ? t('stopAudio') : t('readAloud')}
          </button>
        </div>
      </div>

      {/* Toy Type Visual Photo Cards (horizontal swipe on phone, neat row on desktop) */}
      <section className="space-y-3" aria-label={kn ? 'ಗೊಂಬೆಯ ಪ್ರಕಾರ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your toy type'}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#1E1A16]">
            {kn ? 'ಗೊಂಬೆಯ ಪ್ರಕಾರ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your toy type'}
          </p>
          <p className="text-[11px] text-[#62574C]">
            {kn
              ? 'ಮಾದರಿ ವೆಚ್ಚ ತುಂಬಲು ಚಿತ್ರವನ್ನು ಒತ್ತಿ'
              : 'Tap a picture to fill sample costs, or choose Others to enter your own'}
          </p>
        </div>
        <div className="flex overflow-x-auto gap-2.5 pb-1.5 sm:pb-0 sm:grid sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORY_PRESETS.map((p) => {
            const active = compareCategory === p.category;
            return (
              <button
                key={p.category}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCompareCategory(p.category);
                  if (p.inputs) {
                    onChangeInputs(p.inputs);
                  }
                  setAiResult(null);
                }}
                className={`group relative flex flex-col items-stretch text-left rounded-xl overflow-hidden border transition-all cursor-pointer shrink-0 w-[108px] sm:w-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134739] ${
                  active
                    ? 'border-[#134739] ring-2 ring-[#134739]/25 bg-[#134739] text-[#FFFDF9] shadow-sm'
                    : 'border-[#E3DACB] bg-[#FFFDF9] text-[#1E1A16] hover:border-[#134739]/45 hover:bg-[#FAF4E8]'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1ECE3]">
                  {p.imageUrl ? (
                    <SafeImage
                      src={p.imageUrl}
                      alt={localizeCategory(lang, p.category)}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className={`w-full h-full flex items-center justify-center ${
                        active ? 'bg-[#0E3A2E] text-[#F2D194]' : 'bg-[#F3ECE0] text-[#62574C]'
                      }`}
                    >
                      <SlidersHorizontal className="w-6 h-6" />
                    </div>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#134739] border border-[#FFFDF9]/80 text-[#FFFDF9] inline-flex items-center justify-center shadow-xs"
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="px-2 py-2 text-[11px] font-semibold leading-tight line-clamp-2 min-h-[38px] flex items-center">
                  {p.isCustom
                    ? kn
                      ? 'ಇತರೆ / ಕಸ್ಟಮ್'
                      : 'Other / Custom'
                    : localizeCategory(lang, p.category)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ============ SIMPLE MODE (Default — Artisan-First) ============ */}
      {mode === 'simple' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* 4 Big Friendly Inputs */}
          <section className="lg:col-span-6 bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-2xl text-[#1E1A16]">
              {kn ? 'ನಿಮ್ಮ ಬ್ಯಾಚ್ ಖರ್ಚು' : 'Your batch details'}
            </h2>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="simple-materials" className="block text-sm font-semibold text-[#1E1A16]">
                  {kn ? '1. ಮರ ಮತ್ತು ಬಣ್ಣದ ಒಟ್ಟು ಖರ್ಚು (₹)' : '1. Wood & natural color cost (₹)'}
                </label>
                <input
                  id="simple-materials"
                  type="number"
                  min={0}
                  step={50}
                  value={totalMaterials}
                  onChange={(e) => setMaterialsTotal(e.target.value)}
                  className="w-full px-4 py-3 text-base font-mono tabular-nums bg-[#FAF7F2] border border-[#D4C8B5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25 min-h-[48px]"
                />
                <p className="text-xs text-[#62574C]">
                  {kn ? 'ಆಲೆ ಮರ, ಅರಗು ಕಡ್ಡಿ ಮತ್ತು ನೈಸರ್ಗಿಕ ಬಣ್ಣಗಳು.' : 'Total spent on timber, lac sticks, and botanical dyes for this batch.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="simple-hours" className="block text-sm font-semibold text-[#1E1A16]">
                  {kn ? '2. ಒಟ್ಟು ಕೆಲಸದ ಗಂಟೆಗಳು' : '2. Total hours of work'}
                </label>
                <input
                  id="simple-hours"
                  type="number"
                  min={0}
                  step={0.5}
                  value={inputs.labourHours}
                  onChange={(e) => setNum('labourHours', e.target.value)}
                  className="w-full px-4 py-3 text-base font-mono tabular-nums bg-[#FAF7F2] border border-[#D4C8B5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25 min-h-[48px]"
                />
                <p className="text-xs text-[#62574C]">
                  {kn
                    ? `ನ್ಯಾಯಯುತ ಕೂಲಿ ₹${inputs.labourRate}/ಗಂಟೆ ಎಂದು ಸೇರಿಸಲಾಗಿದೆ.`
                    : `Includes fair artisan wage of ${formatINR(inputs.labourRate)}/hour.`}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="simple-other" className="block text-sm font-semibold text-[#1E1A16]">
                  {kn ? '3. ಪಾಲಿಶ್, ಬಾಕ್ಸ್, ಸಾಗಣೆ & ವಿದ್ಯುತ್ (₹)' : '3. Polish, boxes, travel & power (₹)'}
                </label>
                <input
                  id="simple-other"
                  type="number"
                  min={0}
                  step={50}
                  value={totalOtherCosts}
                  onChange={(e) => setOtherCostsTotal(e.target.value)}
                  className="w-full px-4 py-3 text-base font-mono tabular-nums bg-[#FAF7F2] border border-[#D4C8B5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25 min-h-[48px]"
                />
                <p className="text-xs text-[#62574C]">
                  {kn ? 'ಉಳಿದ ಎಲ್ಲಾ ಸಣ್ಣ ಖರ್ಚುಗಳನ್ನು ಸೇರಿಸಿ.' : 'Any finishing, packaging, transport, or workshop expenses.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="simple-qty" className="block text-sm font-semibold text-[#1E1A16]">
                  {kn ? '4. ಎಷ್ಟು ಗೊಂಬೆಗಳನ್ನು ತಯಾರಿಸಿದಿರಿ?' : '4. How many toys made in this batch?'}
                </label>
                <input
                  id="simple-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={inputs.quantity}
                  onChange={(e) => setNum('quantity', e.target.value)}
                  className="w-full px-4 py-3 text-base font-mono tabular-nums bg-[#FAF7F2] border border-[#D4C8B5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25 min-h-[48px]"
                />
              </div>
            </div>
          </section>

          {/* 3 Big Clear Rupee Answers */}
          <section className="lg:col-span-6 space-y-6">
            <div className="bg-[#134739] text-[#FFFDF9] rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#E5D3B3]">
                  {kn ? 'ನ್ಯಾಯಯುತ ನೇರ ಮಾರಾಟ ಬೆಲೆ' : 'Fair direct selling price'}
                </p>
                <p className="font-display text-5xl sm:text-6xl font-semibold tabular-nums mt-2">
                  {formatINR(calc.recommendedRetailPrice)}
                </p>
                <p className="text-sm text-[#DCE7E2] mt-2">
                  {kn ? 'ಪ್ರತಿ ಒಂದು ಗೊಂಬೆಗೆ ಶಿಫಾರಸು ಮಾಡಿದ ಬೆಲೆ.' : 'Recommended price per toy when selling directly to buyers.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-6 pt-5 border-t border-white/15">
                <div>
                  <p className="text-xs text-[#DCE7E2]">{kn ? 'ನಿಮ್ಮ ತಯಾರಿಕಾ ವೆಚ್ಚ' : 'Your cost per toy'}</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                    {formatINR(calc.unitCost)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#E5D3B3]">{kn ? 'ಹೆಚ್ಚುವರಿ ಉಳಿತಾಯ' : 'Extra kept direct'}</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#F2D194]">
                    +{formatINR(calc.directEarningsGainPerUnit)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {onApplyFairPriceToProduct && (
                  <button
                    type="button"
                    onClick={() => onApplyFairPriceToProduct(calc.recommendedRetailPrice)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FFFDF9] text-[#134739] text-sm font-semibold hover:bg-[#F1ECE3] transition-colors cursor-pointer min-h-[46px]"
                  >
                    {t('useFairPrice')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiAnalyze}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/30 text-[#FFFDF9] text-sm font-semibold hover:bg-white/10 disabled:opacity-60 transition-colors cursor-pointer min-h-[46px]"
                >
                  {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {aiLoading ? t('aiAnalyzing') : kn ? 'AI ಸಲಹೆ ಕೇಳಿ' : 'Ask AI Advisor'}
                </button>
              </div>
            </div>

            {/* Clean Middleman Comparison */}
            <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-6 space-y-3">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold text-[#1E1A16]">
                  {kn ? 'ಮಧ್ಯವರ್ತಿ vs ನೇರ ಮಾರಾಟ' : 'Middleman vs. direct payout'}
                </span>
                <span className="font-mono text-xs text-[#62574C] tabular-nums">
                  {kn ? 'ಮಧ್ಯವರ್ತಿ: ' : 'Middleman: '}
                  {formatINR(calc.middlemanArtisanPayout)}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-[#F1ECE3] overflow-hidden flex">
                <div className="h-full bg-[#9A3F28] transition-all duration-300" style={{ width: `${middlemanPct}%` }} />
                <div className="h-full bg-[#134739] transition-all duration-300" style={{ width: `${100 - middlemanPct}%` }} />
              </div>
              <p className="text-xs text-[#62574C] leading-relaxed">
                {kn
                  ? `ನೇರವಾಗಿ ಮಾರಾಟ ಮಾಡಿದರೆ ಪ್ರತಿ ಗೊಂಬೆಗೆ ${formatINR(calc.directEarningsGainPerUnit)} ಹೆಚ್ಚು ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಉಳಿಯುತ್ತದೆ. ಸಗಟು (ಹೆಚ್ಚು ಸಂಖ್ಯೆ) ಬೆಲೆ ಅಂದಾಜು: ${formatINR(calc.wholesalePrice)}.`
                  : `Selling directly keeps ${formatINR(calc.directEarningsGainPerUnit)} more per toy in your workshop. Suggested wholesale price for bulk buyers: ${formatINR(calc.wholesalePrice)}.`}
              </p>
            </div>

            {/* AI Response or Error (works identically in Simple Mode!) */}
            {aiError && (
              <div className="p-4 rounded-xl bg-[#9A3F28]/8 border border-[#9A3F28]/25 flex items-start gap-2.5 text-xs text-[#9A3F28]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{aiError}</p>
              </div>
            )}

            {aiResult && (
              <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-6 space-y-3 animate-fade-up">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg text-[#1E1A16]">{aiResult.headline}</h3>
                  <span className="text-xs font-semibold text-[#134739]">
                    {healthLabel[aiResult.marginHealth] ?? aiResult.marginHealth}
                  </span>
                </div>
                <p className="text-sm text-[#62574C] leading-relaxed">{aiResult.summary}</p>
                <p className="text-xs text-[#1E1A16] pt-2 border-t border-[#E3DACB]">
                  <strong>{kn ? 'ಮುಂದಿನ ಹೆಜ್ಜೆ: ' : 'Next step: '}</strong>
                  {aiResult.recommendedAction}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#62574C]">
                    {kn ? 'AI ಸೂಚಿಸಿದ ಬೆಲೆ: ' : 'AI suggested price: '}
                    <strong className="font-mono text-[#134739]">{formatINR(aiResult.suggestedDirectRetail)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeInputs({ ...inputs, sellingPriceOverride: aiResult.suggestedDirectRetail })}
                    className="font-semibold text-[#134739] hover:underline cursor-pointer"
                  >
                    {kn ? 'ಈ ಬೆಲೆ ಬಳಸಿ →' : 'Use this amount →'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMode('detailed')}
              className="text-xs font-semibold text-[#62574C] hover:text-[#134739] transition-colors cursor-pointer"
            >
              {kn
                ? 'ಮಾರ್ಜಿನ್ %, ಗ್ರಾಫ್ ಮತ್ತು ಪೂರ್ಣ ವೆಚ್ಚ ವಿಂಗಡಣೆ ಬೇಕೇ? ವಿವರವಾದ ವಿಧಾನ ತೆರೆಯಿರಿ →'
                : 'Need margin %, breakage buffer, or full charts? Open Detailed Mode →'}
            </button>
          </section>
        </div>
      )}

      {/* ============ DETAILED MODE (Full Pro Lab for Mentors & Power Users) ============ */}
      {mode === 'detailed' && (
        <div className="space-y-8">
          <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#62574C]">
                {kn ? 'ಮರ / ಅರಗು ದರ ಬದಲಾವಣೆ ಪರೀಕ್ಷಿಸಿ' : 'Simulate timber & lac price change'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[-10, 10, 20, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyShock(pct)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer transition-colors ${
                      pct < 0
                        ? 'border-[#134739]/30 bg-[#134739]/8 text-[#134739] hover:bg-[#134739]/15'
                        : 'border-[#9A3F28]/30 bg-[#9A3F28]/8 text-[#9A3F28] hover:bg-[#9A3F28]/15'
                    }`}
                  >
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onChangeInputs(DEFAULT_INPUTS);
                  setAiResult(null);
                  setAiError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FAF7F2] border border-[#E3DACB] text-[#1E1A16] rounded-lg hover:bg-[#F1ECE3] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('resetInputs')}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FAF7F2] border border-[#E3DACB] text-[#1E1A16] rounded-lg hover:bg-[#F1ECE3] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t('exportCsv')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left 10-Field Production Inputs */}
            <section className="lg:col-span-5 bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 sm:p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl text-[#1E1A16]">
                  {kn ? 'ಉತ್ಪಾದನಾ ವೆಚ್ಚಗಳು (ಪೂರ್ಣ ಬ್ಯಾಚ್)' : 'Production Costs (Full Batch)'}
                </h2>
                <p className="text-xs text-[#62574C] mt-0.5">
                  {kn
                    ? 'ಬ್ಯಾಚ್ ಪ್ರಮಾಣದಿಂದ ಭಾಗಿಸಿ ನಿಜವಾದ ಪ್ರತಿ ಘಟಕದ ವೆಚ್ಚ ತೋರಿಸಲಾಗುತ್ತದೆ.'
                    : 'Automatically divided by batch quantity for exact per-toy costing.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {inputFields.map(({ key, label, hint, step }) => (
                  <div key={key} className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1E1A16]">{label}</label>
                    <input
                      type="number"
                      min={0}
                      step={step || '10'}
                      value={inputs[key] ?? 0}
                      onChange={(e) => setNum(key, e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF7F2] border border-[#E3DACB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                    />
                    <p className="text-[11px] text-[#62574C] leading-snug">{hint}</p>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#E3DACB] space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label className="font-semibold text-[#1E1A16]">{t('desiredMarkup')}</label>
                    <span className="font-mono font-bold tabular-nums text-[#134739]">
                      {inputs.desiredMarkupPct ?? 65}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={inputs.desiredMarkupPct ?? 65}
                    onChange={(e) =>
                      onChangeInputs({ ...inputs, desiredMarkupPct: Number(e.target.value), sellingPriceOverride: undefined })
                    }
                    className="w-full accent-[#134739] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1E1A16]">{t('priceOverride')}</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={inputs.sellingPriceOverride ?? ''}
                    placeholder={`Auto (${calc.recommendedRetailPrice.toFixed(2)})`}
                    onChange={(e) => setNum('sellingPriceOverride', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF7F2] border border-[#E3DACB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1E1A16]">
                    {kn ? 'ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ ವರ್ಗ' : 'Market benchmark category'}
                  </label>
                  <select
                    value={compareCategory}
                    onChange={(e) => setCompareCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E3DACB] rounded-lg"
                  >
                    {Array.from(new Set(observations.map((o) => o.category))).map((cat) => (
                      <option key={cat} value={cat}>
                        {localizeCategory(lang, cat)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3DACB] space-y-2.5">
                <label className="block text-xs font-semibold text-[#1E1A16]">
                  {kn ? 'ಈ ಸನ್ನಿವೇಶವನ್ನು ಉಳಿಸಿ' : 'Save this scenario'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={scenarioTitle}
                    onChange={(e) => setScenarioTitle(e.target.value)}
                    placeholder={kn ? 'ಉದಾ: ಮಳೆಗಾಲದ ಮರ +20%' : 'e.g., Monsoon wood +20%'}
                    className="flex-1 px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E3DACB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#134739] text-[#FFFDF9] rounded-lg hover:bg-[#0D352A] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {t('saveScenario')}
                  </button>
                </div>
                {feedback && <p className="text-xs text-[#134739] font-medium">{feedback}</p>}
              </div>
            </section>

            {/* Right Metrics, AI Advisor & Charts */}
            <section className="lg:col-span-7 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-xl p-4">
                  <p className="text-[11px] font-medium text-[#62574C]">{t('totalBatchCost')}</p>
                  <p className="font-mono text-lg font-bold tabular-nums text-[#1E1A16] mt-1">
                    {formatINR(calc.totalProductionCost)}
                  </p>
                </div>
                <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-xl p-4">
                  <p className="text-[11px] font-medium text-[#62574C]">{t('costPerUnit')}</p>
                  <p className="font-mono text-lg font-bold tabular-nums text-[#1E1A16] mt-1">
                    {formatINR(calc.unitCost)}
                  </p>
                </div>
                <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-xl p-4">
                  <p className="text-[11px] font-semibold text-[#87560A]">{t('wholesaleScenario')}</p>
                  <p className="font-mono text-lg font-bold tabular-nums text-[#87560A] mt-1">
                    {formatINR(calc.wholesalePrice)}
                  </p>
                  <p className="text-[11px] font-mono text-[#62574C] mt-0.5 tabular-nums">
                    {calc.wholesaleGrossMarginPct.toFixed(1)}% {kn ? 'ಮಾರ್ಜಿನ್' : 'margin'}
                  </p>
                </div>
                <div className="bg-[#134739] rounded-xl p-4 text-[#FFFDF9]">
                  <p className="text-[11px] font-semibold text-[#E5D3B3]">{t('retailScenario')}</p>
                  <p className="font-mono text-lg font-bold tabular-nums mt-1">
                    {formatINR(calc.recommendedRetailPrice)}
                  </p>
                  <p className="text-[11px] font-mono text-white/85 mt-0.5 tabular-nums">
                    {calc.retailGrossMarginPct.toFixed(1)}% {kn ? 'ಮಾರ್ಜಿನ್' : 'margin'}
                  </p>
                </div>
              </div>

              <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl text-[#1E1A16]">{kn ? 'AI ಬೆಲೆ ಸಲಹೆಗಾರ' : 'AI Fair Pricing Advisor'}</h2>
                    <p className="text-xs text-[#62574C] mt-0.5">
                      {kn
                        ? 'ನಿಮ್ಮ ವೆಚ್ಚ, ಕೂಲಿ ಮತ್ತು ಸ್ಥಳೀಯ ಮಾರುಕಟ್ಟೆ ದರಗಳನ್ನು ವಿಶ್ಲೇಷಿಸುತ್ತದೆ.'
                        : 'Server-side analysis of your costs, living wage, and market benchmarks.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={handleAiAnalyze}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#134739] hover:bg-[#0D352A] text-[#FFFDF9] text-xs font-semibold disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      {aiLoading ? t('aiAnalyzing') : t('aiAnalyzeBtn')}
                    </button>
                    {onApplyFairPriceToProduct && (
                      <button
                        type="button"
                        onClick={() => onApplyFairPriceToProduct(calc.recommendedRetailPrice)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#134739] text-[#134739] hover:bg-[#134739]/8 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t('useFairPrice')}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {aiError && (
                  <div className="p-3.5 rounded-lg bg-[#9A3F28]/8 border border-[#9A3F28]/25 flex items-start gap-2.5 text-xs text-[#9A3F28]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p>{aiError}</p>
                  </div>
                )}

                {aiResult && (
                  <div className="p-4 sm:p-5 rounded-xl bg-[#FAF7F2] border border-[#E3DACB] space-y-3 animate-fade-up">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg text-[#1E1A16]">{aiResult.headline}</h3>
                      <span className="text-xs font-semibold text-[#134739]">
                        {healthLabel[aiResult.marginHealth] ?? aiResult.marginHealth}
                      </span>
                    </div>
                    <p className="text-sm text-[#62574C] leading-relaxed">{aiResult.summary}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E3DACB]">
                      <div>
                        <p className="text-[11px] font-semibold text-[#134739]">{kn ? 'ಶಿಫಾರಸು' : 'Recommended Action'}</p>
                        <p className="text-xs text-[#1E1A16] mt-1 leading-relaxed">{aiResult.recommendedAction}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#87560A]">{kn ? 'ಚೌಕಾಸಿ ಸಲಹೆ' : 'Negotiation Tip'}</p>
                        <p className="text-xs text-[#1E1A16] mt-1 leading-relaxed">{aiResult.negotiationTip}</p>
                      </div>
                    </div>
                    {aiResult.riskFlags.length > 0 && (
                      <ul className="space-y-1 text-xs text-[#9A3F28] list-disc pl-4 pt-1">
                        {aiResult.riskFlags.map((flag, i) => (
                          <li key={i}>{flag}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl text-[#1E1A16] inline-flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#134739]" />
                    {kn ? 'ಮಧ್ಯವರ್ತಿ vs ನೇರ ಮಾರಾಟ ಆದಾಯ' : 'Artisan Earnings Comparison'}
                  </h2>
                  <span className="text-xs font-semibold text-[#134739] tabular-nums">
                    +{formatINR(calc.directEarningsGainPerUnit)} {kn ? '/ ಘಟಕಕ್ಕೆ ಹೆಚ್ಚುವರಿ' : 'extra per unit direct'}
                  </span>
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparisonChartData} margin={{ left: 8, right: 16, top: 8, bottom: 4 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#62574C' }} />
                      <YAxis tickFormatter={(v) => `₹${v}`} tick={{ fontSize: 11, fill: '#62574C' }} />
                      <Tooltip formatter={(val: unknown) => [formatINR(Number(val)), kn ? 'ಮೊತ್ತ' : 'Amount']} />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {comparisonChartData.map((entry) => (
                          <Cell key={entry.label} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-xl text-[#1E1A16]">{kn ? 'ಬ್ಯಾಚ್ ವೆಚ್ಚ ವಿಂಗಡಣೆ' : 'Batch Cost Breakdown'}</h2>
                  <p className="text-xs font-mono tabular-nums text-[#62574C]">
                    {t('effectiveMarkup')}: {calc.effectiveMarkupPct.toFixed(1)}% · {t('grossMargin')}:{' '}
                    {calc.retailGrossMarginPct.toFixed(1)}% · {t('breakEvenUnits')}: {calc.breakEvenUnitsAtRetail}/
                    {inputs.quantity}
                  </p>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={calc.costBreakdown} layout="vertical" margin={{ left: 16, right: 24, top: 4, bottom: 4 }}>
                      <XAxis type="number" tickFormatter={(v) => `₹${v}`} tick={{ fontSize: 11, fill: '#62574C' }} />
                      <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11, fill: '#1E1A16' }} />
                      <Tooltip formatter={(val: unknown) => [formatINR(Number(val)), kn ? 'ವೆಚ್ಚ' : 'Cost']} />
                      <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                        {calc.costBreakdown.map((entry, index) => (
                          <Cell key={entry.key} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-lg text-[#1E1A16]">
                    {kn ? 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಹೋಲಿಕೆ' : `Benchmark · ${localizeCategory(lang, compareCategory)}`}
                  </h3>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] text-[#62574C]">{kn ? 'ಸಗಟು ಸರಾಸರಿ' : 'Avg Wholesale'}</p>
                      <p className="font-mono text-base font-bold tabular-nums text-[#1E1A16] mt-0.5">
                        {avgWholesaleObserved !== null ? formatINR(avgWholesaleObserved) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#62574C]">{kn ? 'ಚಿಲ್ಲರೆ ಸರಾಸರಿ' : 'Avg Retail'}</p>
                      <p className="font-mono text-base font-bold tabular-nums text-[#1E1A16] mt-0.5">
                        {avgRetailObserved !== null ? formatINR(avgRetailObserved) : '—'}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#62574C]">
                    {kn ? 'ಮೂಲ: ' : 'Source: '}
                    {Array.from(
                      new Set(matchingObservations.map((o) => STATUS_LABELS[o.provenance]?.[lang] ?? o.provenance)),
                    ).join(', ') || (kn ? 'ಲಭ್ಯವಿಲ್ಲ' : 'None')}
                  </p>
                </div>

                <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-2xl p-5 space-y-2">
                  <h3 className="font-display text-lg text-[#1E1A16]">
                    {kn ? 'ಲೆಕ್ಕಾಚಾರದ ಊಹೆಗಳು' : 'Methodology & Warnings'}
                  </h3>
                  <ul className="space-y-1 text-[11px] text-[#62574C] list-disc pl-4 leading-relaxed">
                    {calc.assumptions.slice(0, 3).map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                  {calc.missingDataWarnings.length > 0 && (
                    <div className="pt-2 border-t border-[#E3DACB] space-y-1">
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#87560A]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {kn ? 'ಪರಿಶೀಲಿಸಬೇಕಾದ ಶೂನ್ಯ ಮೌಲ್ಯಗಳು' : 'Missing or zero inputs'}
                      </p>
                      <ul className="space-y-0.5 text-[11px] text-[#62574C] list-disc pl-4">
                        {calc.missingDataWarnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Saved Scenarios Table */}
          <section className="space-y-4 pt-6 border-t border-[#E3DACB]">
            <h2 className="font-display text-2xl text-[#1E1A16]">
              {kn ? 'ಉಳಿಸಿದ ಸನ್ನಿವೇಶಗಳು' : 'Saved Scenarios'} ·{' '}
              <span className="font-mono text-lg tabular-nums">{scenarios.length}</span>
            </h2>
            {scenarios.length === 0 ? (
              <p className="text-sm text-[#62574C]">
                {user
                  ? kn
                    ? 'ವೆಚ್ಚ ಬದಲಾವಣೆಗಳನ್ನು ಹೋಲಿಸಲು ಮೇಲೆ ಸನ್ನಿವೇಶವನ್ನು ಉಳಿಸಿ.'
                    : 'Save a calculation above to compare cost changes side by side.'
                  : kn
                    ? 'ನಿಮ್ಮ ಬೆಲೆ ಸನ್ನಿವೇಶಗಳನ್ನು ಉಳಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.'
                    : 'Sign in to save and restore pricing scenarios.'}
              </p>
            ) : (
              <div className="bg-[#FFFDF9] border border-[#E3DACB] rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-[#E3DACB] bg-[#F1ECE3]/60 text-xs text-[#62574C]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">{kn ? 'ಸನ್ನಿವೇಶ' : 'Scenario'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಘಟಕಗಳು' : 'Batch'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಘಟಕ ವೆಚ್ಚ' : 'Unit Cost'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಚಿಲ್ಲರೆ ಬೆಲೆ' : 'Retail Price'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಮಾರ್ಜಿನ್' : 'Margin'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಕ್ರಮ' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DACB]">
                    {scenarios.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3 px-4 font-medium text-[#1E1A16]">{s.title}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{s.quantity}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(s.unitCost)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(s.sellingPrice)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{s.grossMarginPct.toFixed(1)}%</td>
                        <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => restoreScenario(s)}
                            className="text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
                          >
                            {kn ? 'ಮರುಸ್ಥಾಪಿಸಿ' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScenario(s.id)}
                            aria-label={kn ? 'ಸನ್ನಿವೇಶ ಅಳಿಸಿ' : 'Delete scenario'}
                            className="text-[#62574C] hover:text-[#9A3F28] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
