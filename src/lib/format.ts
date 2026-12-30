/**
 * Centralized Currency & Numeric Formatting Utilities for GombeSatya.
 * Guarantees consistent 2-decimal Rupee formatting (e.g., ₹200.20, ₹1,450.00).
 */

export function round2(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number | undefined | null): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatINRPlain(amount: number | undefined | null): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return safe.toFixed(2);
}

export function formatPct(pct: number | undefined | null): string {
  const safe = typeof pct === 'number' && Number.isFinite(pct) ? pct : 0;
  return `${safe.toFixed(1)}%`;
}
