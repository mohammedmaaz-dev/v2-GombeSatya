import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { Language } from '../types/domain';
import { useT } from '../lib/i18n';

interface CartStepperButtonProps {
  lang: Language;
  quantity: number;
  maxStock: number;
  productName: string;
  size?: 'sm' | 'md' | 'lg';
  onAdd: () => void;
  onUpdateQty: (delta: number) => void;
}

/**
 * Reusable inline cart button that morphs from "Add to Bag" into a tactile "- 1 +" / "- 2 +" stepper.
 */
export function CartStepperButton({
  lang,
  quantity,
  maxStock,
  productName,
  size = 'sm',
  onAdd,
  onUpdateQty,
}: CartStepperButtonProps) {
  const t = useT(lang);
  const outOfStock = maxStock <= 0;
  const atLimit = quantity >= maxStock;

  if (outOfStock) {
    return (
      <button
        type="button"
        disabled
        className={`rounded-lg bg-[#DED7C9] text-[#5A4E42] font-semibold whitespace-nowrap cursor-not-allowed ${
          size === 'lg' ? 'w-full py-3 px-4 text-sm' : 'px-3.5 py-2 text-xs'
        }`}
      >
        {t('outOfStock')}
      </button>
    );
  }

  if (quantity > 0) {
    return (
      <div
        role="group"
        aria-label={`${productName} ${lang === 'kn' ? 'ಪ್ರಮಾಣ' : 'quantity in bag'}`}
        className={`inline-flex items-center justify-between rounded-lg border border-[#134739] bg-[#134739] text-white shadow-xs animate-pop ${
          size === 'lg' ? 'w-full h-11 px-1.5' : 'h-8.5 px-1'
        }`}
      >
        <button
          type="button"
          onClick={() => onUpdateQty(-1)}
          aria-label={lang === 'kn' ? `${productName} 1 ಕಡಿಮೆ ಮಾಡಿ` : `Remove 1 ${productName}`}
          className={`inline-flex items-center justify-center rounded-md hover:bg-white/15 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
            size === 'lg' ? 'w-9 h-8' : 'w-7 h-6.5'
          }`}
        >
          <Minus className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2.4} />
        </button>
        <span
          aria-live="polite"
          className={`font-mono font-semibold tabular-nums text-center select-none ${
            size === 'lg' ? 'px-4 text-sm min-w-[3.5rem]' : 'px-2 text-xs min-w-[2.1rem]'
          }`}
        >
          {quantity}
        </span>
        <button
          type="button"
          disabled={atLimit}
          onClick={() => onUpdateQty(1)}
          aria-label={lang === 'kn' ? `${productName} 1 ಸೇರಿಸಿ` : `Add 1 more ${productName}`}
          title={atLimit ? (lang === 'kn' ? `ಗರಿಷ್ಠ ದಾಸ್ತಾನು ${maxStock}` : `Max stock (${maxStock}) reached`) : undefined}
          className={`inline-flex items-center justify-center rounded-md hover:bg-white/15 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
            size === 'lg' ? 'w-9 h-8' : 'w-7 h-6.5'
          }`}
        >
          <Plus className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2.4} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onAdd}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#134739] text-white font-semibold hover:bg-[#0D352A] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134739] ${
        size === 'lg' ? 'w-full py-3 px-4 text-sm' : 'px-3.5 py-2 text-xs'
      }`}
    >
      <ShoppingBag className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      <span>{t('addToBag')}</span>
    </button>
  );
}
