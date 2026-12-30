import { calculateFairPricing, type PricingInputs } from './pricing';
import { formatINR } from './format';
import type { Language, MarketObservation, Order, Product } from '../types/domain';

export interface LocalAssistantContext {
  lang: Language;
  products: Product[];
  orders: Order[];
  wishlistCount: number;
  observations: MarketObservation[];
  pricing: PricingInputs;
}

/**
 * Localized keyword + deterministic math assistant for GombeSaathi.
 * Runs locally with zero paid API dependency and strictly formats rupees to 2 decimals.
 */
export function answerGombeSaathiLocal(
  rawQuestion: string,
  ctx: LocalAssistantContext,
): { answer: string; topic: string; suggestions: string[] } {
  const q = rawQuestion.trim().toLowerCase();
  const isKn = ctx.lang === 'kn';
  const calc = calculateFairPricing(ctx.pricing);

  const hasAny = (words: string[]) => words.some((w) => q.includes(w));

  // 1. Markup vs Margin
  if (hasAny(['markup', 'margin', 'difference', 'ಮಾರ್ಕಪ್', 'ಮಾರ್ಜಿನ್', 'ಲಾಭಾಂಶ', 'ವ್ಯತ್ಯಾಸ'])) {
    return {
      topic: isKn ? 'ಮಾರ್ಕಪ್ ಮತ್ತು ಮಾರ್ಜಿನ್' : 'Markup vs Gross Margin',
      answer: isKn
        ? `ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಬೆಲೆ ಪ್ರಯೋಗಾಲಯದ ಪ್ರಕಾರ:\n• ಘಟಕದ ವೆಚ್ಚ: ${formatINR(calc.unitCost)}\n• ಚಿಲ್ಲರೆ ಬೆಲೆ: ${formatINR(calc.recommendedRetailPrice)}\n• ಮಾರ್ಕಪ್ (ವೆಚ್ಚದ ಮೇಲೆ): ${calc.effectiveMarkupPct.toFixed(1)}%\n• ಒಟ್ಟು ಮಾರ್ಜಿನ್ (ಮಾರಾಟ ಬೆಲೆಯ ಮೇಲೆ): ${calc.retailGrossMarginPct.toFixed(1)}%\n\nಮಾರ್ಕಪ್ ಅನ್ನು ವೆಚ್ಚದ ಮೇಲೆ ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ, ಆದರೆ ಮಾರ್ಜಿನ್ ಅನ್ನು ಮಾರಾಟದ ಬೆಲೆಯ ಮೇಲೆ ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ.`
        : `Using your live Pricing Lab figures:\n• Unit cost: ${formatINR(calc.unitCost)}\n• Retail price: ${formatINR(calc.recommendedRetailPrice)}\n• Effective Markup (profit ÷ unit cost): ${calc.effectiveMarkupPct.toFixed(1)}%\n• Gross Margin (profit ÷ selling price): ${calc.retailGrossMarginPct.toFixed(1)}%\n\nEvery ₹1.00 sold retains ₹${(calc.retailProfitPerUnit / Math.max(1, calc.recommendedRetailPrice)).toFixed(2)} gross profit. Quote wholesale buyers using Gross Margin so discounts never wipe out artisan wages.`,
      suggestions: isKn
        ? ['ಮರದ ವೆಚ್ಚ 20% ಹೆಚ್ಚಾದರೆ ಏನಾಗುತ್ತದೆ?', 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆಯೊಂದಿಗೆ ಹೋಲಿಸಿ']
        : ['What if wood cost increases by 20%?', 'Compare with similar market prices'],
    };
  }

  // 2. What-if wood / material cost spike
  if (hasAny(['wood', 'timber', 'increase', '20%', '10%', 'cost rise', 'spike', 'material', 'ಮರ', 'ಹೆಚ್ಚಾದರೆ', 'ಬಣ್ಣ', 'ಅರಗು'])) {
    const bumpPct = q.includes('10%') ? 10 : q.includes('15%') ? 15 : q.includes('30%') ? 30 : 20;
    const spiked = calculateFairPricing({
      ...ctx.pricing,
      woodCost: Math.round(ctx.pricing.woodCost * (1 + bumpPct / 100) * 100) / 100,
      lacquerCost: Math.round(ctx.pricing.lacquerCost * (1 + bumpPct / 200) * 100) / 100,
    });
    const delta = spiked.unitCost - calc.unitCost;
    return {
      topic: isKn ? 'ವೆಚ್ಚ ಏರಿಕೆ ವಿಶ್ಲೇಷಣೆ' : 'Material Cost Impact',
      answer: isKn
        ? `ಮರದ ವೆಚ್ಚ ${bumpPct}% ಹೆಚ್ಚಾದರೆ (ಅರಗು ${Math.round(bumpPct / 2)}%):\n• ಹೊಸ ಘಟಕದ ವೆಚ್ಚ: ${formatINR(spiked.unitCost)} (+${formatINR(delta)} ಪ್ರತಿ ಘಟಕ)\n• ಶಿಫಾರಸು ಮಾಡಿದ ಹೊಸ ಚಿಲ್ಲರೆ ಬೆಲೆ: ${formatINR(spiked.recommendedRetailPrice)}\n• ಲಾಭ-ನಷ್ಟ ಸಮತೋಲನ: ${spiked.breakEvenUnitsAtRetail} / ${ctx.pricing.quantity} ಘಟಕಗಳು.`
        : `Sensitivity test (+${bumpPct}% timber cost, +${Math.round(bumpPct / 2)}% lacquer cost):\n• New unit cost: ${formatINR(spiked.unitCost)} (+${formatINR(delta)} per piece)\n• Updated fair retail price: ${formatINR(spiked.recommendedRetailPrice)}\n• Updated wholesale price: ${formatINR(spiked.wholesalePrice)}\n• Break-even at retail: ${spiked.breakEvenUnitsAtRetail} of ${ctx.pricing.quantity} units.\n\nIf you keep your old price unchanged, your margin drops by ${formatINR(delta)} per toy.`,
      suggestions: isKn
        ? ['ನ್ಯಾಯಯುತ ಬೆಲೆ ಎಷ್ಟು?', 'ಮಾರ್ಕಪ್ ಮತ್ತು ಮಾರ್ಜಿನ್ ವ್ಯತ್ಯಾಸ']
        : ['How should I price this product?', 'Explain markup vs gross margin'],
    };
  }

  // 3. Fair price / break-even
  if (hasAny(['price', 'fair', 'break', 'even', 'unit', 'calculate', 'cost', 'ಬೆಲೆ', 'ವೆಚ್ಚ', 'ಸಮತೋಲನ', 'ಲೆಕ್ಕ'])) {
    const warnings =
      calc.missingDataWarnings.length > 0
        ? `\n\n${isKn ? 'ಗಮನಿಸಿ' : 'Missing inputs to check'}: ${calc.missingDataWarnings[0]}`
        : '';
    return {
      topic: isKn ? 'ನ್ಯಾಯಯುತ ಬೆಲೆ ಸಲಹೆ' : 'Fair Pricing Breakdown',
      answer: isKn
        ? `ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಬ್ಯಾಚ್ (${ctx.pricing.quantity} ಘಟಕಗಳು):\n• ಒಟ್ಟು ಉತ್ಪಾದನಾ ವೆಚ್ಚ: ${formatINR(calc.totalProductionCost)}\n• ಒಂದು ಘಟಕದ ವೆಚ್ಚ: ${formatINR(calc.unitCost)}\n• ಸಗಟು ಬೆಲೆ: ${formatINR(calc.wholesalePrice)} (${calc.wholesaleGrossMarginPct.toFixed(1)}% ಮಾರ್ಜಿನ್)\n• ಶಿಫಾರಸು ಚಿಲ್ಲರೆ ಬೆಲೆ: ${formatINR(calc.recommendedRetailPrice)} (${calc.retailGrossMarginPct.toFixed(1)}% ಮಾರ್ಜಿನ್)\n• ನೇರ ಮಾರಾಟ ಹೆಚ್ಚುವರಿ ಲಾಭ: +${formatINR(calc.directEarningsGainPerUnit)} / ಘಟಕ\n• ಲಾಭ-ನಷ್ಟ ಸಮತೋಲನ: ${calc.breakEvenUnitsAtRetail} ಘಟಕಗಳು.${warnings}`
        : `Based on your current Pricing Lab batch (${ctx.pricing.quantity} units):\n• Total production cost: ${formatINR(calc.totalProductionCost)}\n• Unit cost: ${formatINR(calc.unitCost)}\n• Wholesale scenario: ${formatINR(calc.wholesalePrice)} (${calc.wholesaleGrossMarginPct.toFixed(1)}% gross margin)\n• Direct retail scenario: ${formatINR(calc.recommendedRetailPrice)} (${calc.retailGrossMarginPct.toFixed(1)}% gross margin · ${calc.effectiveMarkupPct.toFixed(1)}% markup)\n• Extra direct gain vs. typical middleman: +${formatINR(calc.directEarningsGainPerUnit)} per unit\n• Break-even units: Sell ${calc.breakEvenUnitsAtRetail} of ${ctx.pricing.quantity} pieces at retail.${warnings}`,
      suggestions: isKn
        ? ['ಮರದ ವೆಚ್ಚ 20% ಹೆಚ್ಚಾದರೆ?', 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಹೋಲಿಕೆ']
        : ['What if wood cost increases by 20%?', 'Compare with similar market prices'],
    };
  }

  // 4. Market comparison
  if (hasAny(['market', 'compare', 'benchmark', 'wholesale', 'retail', 'survey', 'ಮಾರುಕಟ್ಟೆ', 'ಹೋಲಿಕೆ', 'ಸಗಟು', 'ಚಿಲ್ಲರೆ'])) {
    const retailObs = ctx.observations.filter((o) => o.priceType === 'retail');
    const wsObs = ctx.observations.filter((o) => o.priceType === 'wholesale');
    const avgR = retailObs.length ? retailObs.reduce((s, o) => s + o.observedPrice, 0) / retailObs.length : 0;
    const avgW = wsObs.length ? wsObs.reduce((s, o) => s + o.observedPrice, 0) / wsObs.length : 0;
    const demoCount = ctx.observations.filter((o) => o.provenance === 'demo' || o.provenance === 'estimated').length;
    return {
      topic: isKn ? 'ಮಾರುಕಟ್ಟೆ ಅವಲೋಕನ' : 'Market Comparison',
      answer: isKn
        ? `ಲಭ್ಯವಿರುವ ${ctx.observations.length} ಮಾರುಕಟ್ಟೆ ದಾಖಲೆಗಳಲ್ಲಿ:\n• ಸರಾಸರಿ ಸಗಟು ಬೆಲೆ: ${formatINR(avgW)}\n• ಸರಾಸರಿ ಚಿಲ್ಲರೆ ಬೆಲೆ: ${formatINR(avgR)}\n• ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಶಿಫಾರಸು ಚಿಲ್ಲರೆ ಬೆಲೆ: ${formatINR(calc.recommendedRetailPrice)}\n\nಗಮನಿಸಿ: ಇದರಲ್ಲಿ ${demoCount} ದಾಖಲೆಗಳು ಪ್ರದರ್ಶನ/ಅಂದಾಜು ಮೌಲ್ಯಗಳಾಗಿವೆ.`
        : `Across ${ctx.observations.length} logged market observations (${demoCount} labeled demo/estimated):\n• Observed wholesale average: ${formatINR(avgW)}\n• Observed retail average: ${formatINR(avgR)}\n• Your Pricing Lab retail target: ${formatINR(calc.recommendedRetailPrice)}\n\nAlways compare similar product sizes and wood types inside Market Benchmarks before confirming bulk orders.`,
      suggestions: isKn
        ? ['ಆರ್ಡರ್ ಮತ್ತು ಇಷ್ಟದ ಪಟ್ಟಿ ವಿವರ', 'ಜಿಐ ಮತ್ತು ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್']
        : ['Check my orders and wishlist', 'How does GI verification work?'],
    };
  }

  // 5. Orders / wishlist
  if (hasAny(['order', 'sale', 'revenue', 'wishlist', 'fav', 'bought', 'bag', 'cart', 'ಆರ್ಡರ್', 'ಮಾರಾಟ', 'ಇಷ್ಟ', 'ಖರೀದಿ'])) {
    const revenue = ctx.orders.reduce((s, o) => s + o.totalAmount, 0);
    return {
      topic: isKn ? 'ಆರ್ಡರ್ ಮತ್ತು ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Orders & Saved Favourites',
      answer: isKn
        ? `ನಿಮ್ಮ ಖಾತೆಯ ಸಾರಾಂಶ:\n• ಒಟ್ಟು ಪ್ರಾಯೋಗಿಕ ಆರ್ಡರ್‌ಗಳು: ${ctx.orders.length}\n• ಒಟ್ಟು ಮೌಲ್ಯ: ${formatINR(revenue)}\n• ಇಷ್ಟದ ಪಟ್ಟಿಯಲ್ಲಿರುವ ಉತ್ಪನ್ನಗಳು: ${ctx.wishlistCount}\n• ಪ್ರಕಟಿಸಿದ ಉತ್ಪನ್ನಗಳು: ${ctx.products.length}\n\nಎಲ್ಲಾ ಆರ್ಡರ್‌ಗಳು ಪ್ರಾಯೋಗಿಕ (Simulated) ಆಗಿವೆ.`
        : `Here is your live account summary:\n• Simulated orders recorded: ${ctx.orders.length}\n• Total simulated order value: ${formatINR(revenue)}\n• Wishlist items saved: ${ctx.wishlistCount}\n• Published listings: ${ctx.products.length}\n\nOpen Studio → Orders or Saved to track statuses and move favourites straight to your Bag.`,
      suggestions: isKn
        ? ['ನ್ಯಾಯಯುತ ಬೆಲೆ ಲೆಕ್ಕ ಹಾಕಿ', 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಮಾಹಿತಿ']
        : ['How should I price this product?', 'What artisan schemes exist?'],
    };
  }

  // 6. GI tag / passport
  if (hasAny(['gi', 'passport', 'qr', 'certif', 'authentic', 'verify', 'ಜಿಐ', 'ಪಾಸ್‌ಪೋರ್ಟ್', 'ದೃಢೀಕರಣ'])) {
    return {
      topic: isKn ? 'ಜಿಐ ಮತ್ತು ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್' : 'GI & Craft Passports',
      answer: isKn
        ? `ಪ್ರತಿ ಉತ್ಪನ್ನಕ್ಕೂ ವಿಶಿಷ್ಟ QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ನೀಡಲಾಗುತ್ತದೆ. ಇದರಲ್ಲಿ ಕುಶಲಕರ್ಮಿಯ ಹೆಸರು, ಮೂಲ, ಮರದ ಪ್ರಕಾರ ಮತ್ತು ಪರಿಶೀಲನೆ ಸ್ಥಿತಿ ಮಾತ್ರ ಇರುತ್ತದೆ (ಖಾಸಗಿ ವೆಚ್ಚಗಳು ಎಂದಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ).\n\nಪ್ರಮುಖ ಸೂಚನೆ: ಗೊಂಬೆಸತ್ಯ ಸ್ವತಂತ್ರವಾಗಿ ಅಧಿಕೃತ ಜಿಐ ಪ್ರಮಾಣಪತ್ರವನ್ನು ನೀಡುವುದಿಲ್ಲ.`
        : `Every listing gets a unique scannable QR Craft Passport showing only public provenance (artisan, workshop, origin, wood, and verification tier) — never private workshop costs or margins.\n\nImportant: GombeSatya does not independently issue official Geographical Indication (GI) certification.`,
      suggestions: isKn
        ? ['ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ತಿಳಿಸಿ', 'ಆಲೆ ಮರದ ಮಹತ್ವ']
        : ['What artisan schemes exist?', 'Why is Aale Mara wood used?'],
    };
  }

  // 7. Schemes
  if (hasAny(['scheme', 'gov', 'vishwakarma', 'pehchan', 'cauvery', 'loan', 'training', 'ಯೋಜನೆ', 'ಸರ್ಕಾರ', 'ತರಬೇತಿ'])) {
    return {
      topic: isKn ? 'ಕುಶಲಕರ್ಮಿ ಯೋಜನೆಗಳು' : 'Artisan Support Schemes',
      answer: isKn
        ? `ಗೊಂಬೆಸತ್ಯದಲ್ಲಿ ಮೂರು ಪ್ರಮುಖ ಅಧಿಕೃತ ಮಾರ್ಗಸೂಚಿಗಳಿವೆ:\n1. ಪಿಎಂ ವಿಶ್ವಕರ್ಮ ಯೋಜನೆ\n2. ಡಿ.ಸಿ. ಹ್ಯಾಂಡಿಕ್ರಾಫ್ಟ್ಸ್ ಪೆಹಚಾನ್ ಗುರುತಿನ ಚೀಟಿ\n3. ಕರ್ನಾಟಕ ಕರಕುಶಲ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಕಾವೇರಿ)`
        : `Check the Schemes tab for official portal links to:\n1. PM Vishwakarma Scheme (recognition, toolkit & skill support)\n2. Office of DC (Handicrafts) Artisan Identity Card (Pehchan)\n3. Karnataka State Handicrafts Development Corporation (KSHDC / Cauvery)`,
      suggestions: isKn
        ? ['ನ್ಯಾಯಯುತ ಬೆಲೆ ಲೆಕ್ಕ', 'ಆಲೆ ಮರ ಮತ್ತು ಅರಗು ಮಾಹಿತಿ']
        : ['How should I price this product?', 'How is Channapatna lacquer made?'],
    };
  }

  // 8. Craft knowledge
  if (hasAny(['aale', 'lac', 'dye', 'history', 'tipu', 'craft', 'story', 'ಇತಿಹಾಸ', 'ಕಲೆ', 'ನೈಸರ್ಗಿಕ'])) {
    return {
      topic: isKn ? 'ಚನ್ನಪಟ್ಟಣ ಕರಕುಶಲ ಪರಂಪರೆ' : 'Craft Heritage & Materials',
      answer: isKn
        ? `ಚನ್ನಪಟ್ಟಣ ಆಟಿಕೆಗಳನ್ನು ಮೃದುವಾದ, ಬಿರುಕು ಬಿಡದ "ಆಲೆ ಮರ" (Wrightia tinctoria) ಬಳಸಿ ತಯಾರಿಸಲಾಗುತ್ತದೆ. ತಿರುಗುವ ಮರಕ್ಕೆ ಅರಿಶಿನ, ನೀಲಿ ಮತ್ತು ಕುಂಕುಮದ ನೈಸರ್ಗಿಕ ಅರಗು ಕಡ್ಡಿಗಳನ್ನು ಒತ್ತಿ, ಕೇದಗೆ ಎಲೆಯಿಂದ ಉಜ್ಜಿ ನೈಸರ್ಗಿಕ ಹೊಳಪು ನೀಡಲಾಗುತ್ತದೆ.`
        : `Channapatna toys are turned from seasoned Aale Mara (Wrightia tinctoria) ivory wood, prized for splinter-free smooth grain. Colored natural lac sticks fuse onto spinning wood via friction heat and polish cleanly with screw-pine leaves.`,
      suggestions: isKn
        ? ['ಬೆಲೆ ಪ್ರಯೋಗಾಲಯ ಮಾಹಿತಿ', 'ಜಿಐ ದೃಢೀಕರಣ ಹೇಗೆ?']
        : ['How should I price this product?', 'How does GI verification work?'],
    };
  }

  return {
    topic: isKn ? 'ಗೊಂಬೆಸಾಥಿ ಸಹಾಯಕ' : 'GombeSaathi Local Assistant',
    answer: isKn
      ? `ನಮಸ್ಕಾರ! ನಾನು ಗೊಂಬೆಸಾಥಿ. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಘಟಕದ ವೆಚ್ಚ ${formatINR(calc.unitCost)} ಮತ್ತು ಶಿಫಾರಸು ಚಿಲ್ಲರೆ ಬೆಲೆ ${formatINR(calc.recommendedRetailPrice)} ಆಗಿದೆ.\n\nನೀವು ಈ ವಿಷಯಗಳನ್ನು ಕೇಳಬಹುದು: ಬೆಲೆ ಲೆಕ್ಕಾಚಾರ, ಮಾರ್ಕಪ್ vs ಮಾರ್ಜಿನ್, ಮರದ ವೆಚ್ಚ ಏರಿಕೆ (+20%), ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ, ಆರ್ಡರ್‌ಗಳು, ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಅಥವಾ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು.`
      : `Namaskara! I am GombeSaathi, running in instant local pricing mode. Your Pricing Lab shows a unit cost of ${formatINR(calc.unitCost)} and a fair retail price of ${formatINR(calc.recommendedRetailPrice)}.\n\nTry asking about:\n• Fair pricing & break-even units\n• Markup vs. gross margin\n• Wood cost spikes (+20%)\n• Market wholesale vs. retail comparison\n• Your orders, wishlist, Craft Passports, or schemes`,
    suggestions: isKn
      ? ['ನ್ಯಾಯಯುತ ಬೆಲೆ ಎಷ್ಟು?', 'ಮಾರ್ಕಪ್ ಮತ್ತು ಮಾರ್ಜಿನ್ ವ್ಯತ್ಯಾಸ', 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆಯೊಂದಿಗೆ ಹೋಲಿಸಿ']
      : ['How should I price this product?', 'Explain markup vs gross margin', 'What if wood cost increases by 20%?'],
  };
}
