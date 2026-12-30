/**
 * Deterministic Fair Pricing & Margin Engine for GombeSatya.
 * Strictly separates markup (% over cost) from gross margin (% of selling price).
 */

export interface PricingInputs {
  woodCost: number;
  lacquerCost: number;
  labourHours: number;
  labourRate: number;
  finishingCost: number;
  packagingCost: number;
  transportCost: number;
  overheadCost: number;
  wastagePct: number;
  quantity: number;
  desiredMarkupPct?: number;
  sellingPriceOverride?: number;
}

export interface PricingResult {
  rawMaterialTotal: number;
  labourTotal: number;
  conversionAndLogisticsTotal: number;
  subtotalBeforeWastage: number;
  wastageAllowance: number;
  totalProductionCost: number;
  unitCost: number;
  wholesaleMarkupPct: number;
  wholesalePrice: number;
  wholesaleProfitPerUnit: number;
  wholesaleGrossMarginPct: number;
  recommendedRetailPrice: number;
  retailProfitPerUnit: number;
  retailGrossMarginPct: number;
  effectiveMarkupPct: number;
  breakEvenUnitsAtRetail: number;
  middlemanArtisanPayout: number;
  directEarningsGainPerUnit: number;
  missingDataWarnings: string[];
  assumptions: string[];
  costBreakdown: Array<{ key: string; label: string; amount: number; sharePct: number }>;
}

const safe = (n: number | undefined, fallback = 0): number => {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return fallback;
  return n;
};

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const inr = (n: number): string =>
  `₹${round2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function calculateFairPricing(raw: PricingInputs): PricingResult {
  const quantity = Math.max(1, Math.round(safe(raw.quantity, 1)));
  const woodCost = safe(raw.woodCost);
  const lacquerCost = safe(raw.lacquerCost);
  const labourHours = safe(raw.labourHours);
  const labourRate = safe(raw.labourRate);
  const finishingCost = safe(raw.finishingCost);
  const packagingCost = safe(raw.packagingCost);
  const transportCost = safe(raw.transportCost);
  const overheadCost = safe(raw.overheadCost);
  const wastagePct = Math.min(90, safe(raw.wastagePct));
  const desiredMarkupPct = Math.min(500, safe(raw.desiredMarkupPct, 65));

  const rawMaterialTotal = round2(woodCost + lacquerCost);
  const labourTotal = round2(labourHours * labourRate);
  const conversionAndLogisticsTotal = round2(finishingCost + packagingCost + transportCost + overheadCost);
  const subtotalBeforeWastage = round2(rawMaterialTotal + labourTotal + conversionAndLogisticsTotal);
  const wastageAllowance = round2(subtotalBeforeWastage * (wastagePct / 100));
  const totalProductionCost = round2(subtotalBeforeWastage + wastageAllowance);
  const unitCost = round2(totalProductionCost / quantity);

  // Wholesale scenario: proportional markup over cost (20%–45% floor/ceiling)
  const wholesaleMarkupPct = round2(Math.max(20, Math.min(45, desiredMarkupPct * 0.55)));
  const wholesalePrice = round2(unitCost * (1 + wholesaleMarkupPct / 100));
  const wholesaleProfitPerUnit = round2(wholesalePrice - unitCost);
  const wholesaleGrossMarginPct = wholesalePrice > 0 ? round2((wholesaleProfitPerUnit / wholesalePrice) * 100) : 0;

  // Retail scenario: uses sellingPriceOverride when simulating exact price, else applies desiredMarkupPct
  const recommendedRetailPrice =
    typeof raw.sellingPriceOverride === 'number' && Number.isFinite(raw.sellingPriceOverride) && raw.sellingPriceOverride > 0
      ? round2(raw.sellingPriceOverride)
      : round2(unitCost * (1 + desiredMarkupPct / 100));

  const retailProfitPerUnit = round2(recommendedRetailPrice - unitCost);
  const retailGrossMarginPct = recommendedRetailPrice > 0 ? round2((retailProfitPerUnit / recommendedRetailPrice) * 100) : 0;
  const effectiveMarkupPct = unitCost > 0 ? round2(((recommendedRetailPrice - unitCost) / unitCost) * 100) : 0;

  // Illustrative traditional middleman payout (~52% of retail price goes to intermediaries)
  const middlemanArtisanPayout = round2(recommendedRetailPrice * 0.48);
  const directEarningsGainPerUnit = round2(Math.max(0, recommendedRetailPrice - middlemanArtisanPayout));

  // Break-even units against total batch production cost at retail price
  const breakEvenUnitsAtRetail =
    recommendedRetailPrice > 0 ? Math.ceil(totalProductionCost / recommendedRetailPrice) : quantity;

  const missingDataWarnings: string[] = [];
  if (woodCost === 0) missingDataWarnings.push('Wood cost (e.g., seasoned Aale Mara timber) is set to ₹0.00.');
  if (labourHours === 0 || labourRate === 0) missingDataWarnings.push('Artisan labour hours or hourly rate is zero; self-labour must be valued fairly.');
  if (packagingCost === 0) missingDataWarnings.push('Protective packaging cost is not included.');
  if (overheadCost === 0) missingDataWarnings.push('Electricity, lathe upkeep, and workshop overhead are set to ₹0.00.');
  if (wastagePct === 0) missingDataWarnings.push('Wastage allowance is 0%; turning & seasoning typically incur 5–12% material loss.');

  const assumptions = [
    `Markup is measured over unit cost (${inr(unitCost)}), while Gross Margin is measured as a share of the final selling price (${inr(recommendedRetailPrice)}).`,
    `Wastage (${wastagePct.toFixed(1)}%) is applied proportionally on top of direct materials, labour, and batch overheads.`,
    `Wholesale scenario assumes a ${wholesaleMarkupPct.toFixed(1)}% markup over unit cost for B2B craft emporium or bulk orders.`,
    `Break-even units (${breakEvenUnitsAtRetail} of ${quantity}) represent full batch cost recovery at the retail price before profit.`,
    `Direct-to-buyer Craft Passport listings help artisans retain up to ${inr(directEarningsGainPerUnit)} more per unit compared to typical ~52% intermediary retail deductions.`,
  ];

  const rawBreakdown = [
    { key: 'wood', label: 'Wood (Timber)', amount: woodCost },
    { key: 'lacquer', label: 'Lacquer & Natural Dyes', amount: lacquerCost },
    { key: 'labour', label: 'Skilled Labour', amount: labourTotal },
    { key: 'finishing', label: 'Finishing & Polishing', amount: finishingCost },
    { key: 'packaging', label: 'Packaging', amount: packagingCost },
    { key: 'transport', label: 'Transport & Logistics', amount: transportCost },
    { key: 'overhead', label: 'Electricity & Overhead', amount: overheadCost },
    { key: 'wastage', label: `Wastage (${wastagePct}%)`, amount: wastageAllowance },
  ];

  const costBreakdown = rawBreakdown
    .filter((item) => item.amount > 0)
    .map((item) => ({
      ...item,
      amount: round2(item.amount),
      sharePct: totalProductionCost > 0 ? round2((item.amount / totalProductionCost) * 100) : 0,
    }));

  return {
    rawMaterialTotal,
    labourTotal,
    conversionAndLogisticsTotal,
    subtotalBeforeWastage,
    wastageAllowance,
    totalProductionCost,
    unitCost,
    wholesaleMarkupPct,
    wholesalePrice,
    wholesaleProfitPerUnit,
    wholesaleGrossMarginPct,
    recommendedRetailPrice,
    retailProfitPerUnit,
    retailGrossMarginPct,
    effectiveMarkupPct,
    breakEvenUnitsAtRetail,
    middlemanArtisanPayout,
    directEarningsGainPerUnit,
    missingDataWarnings,
    assumptions,
    costBreakdown,
  };
}
