import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { Language, OrderItem, UserProfile } from '../types/domain';
import { useT } from '../lib/i18n';
import { formatINR, round2 } from '../lib/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  lang: Language;
  items: OrderItem[];
  user: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onMoveToWishlist: (productId: string) => void;
  onClearBag: () => void;
  onPlaceOrder: (payload: {
    buyerName: string;
    shippingCity: string;
    shippingAddress: string;
    paymentMethodLabel: string;
    promoCode: string;
    discountAmount: number;
    shippingFee: number;
  }) => Promise<string>;
  onOpenAuth: () => void;
}

const FREE_SHIPPING_THRESHOLD = 2000;

export function CartDrawer({
  open,
  lang,
  items,
  user,
  onClose,
  onUpdateQty,
  onRemove,
  onMoveToWishlist,
  onClearBag,
  onPlaceOrder,
  onOpenAuth,
}: CartDrawerProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [buyerName, setBuyerName] = useState(user?.displayName || '');
  const [shippingCity, setShippingCity] = useState(user?.city || 'Bengaluru');
  const [shippingAddress, setShippingAddress] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [lastTotal, setLastTotal] = useState<number>(0);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStep('bag');
        setErr(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const totalCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = round2(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
  const discountAmount = appliedPromo === 'GOMBE10' ? round2(subtotal * 0.1) : 0;
  const shippingFee =
    appliedPromo === 'CHANNAPATNA' || subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : 120;
  const totalAmount = round2(Math.max(0, subtotal - discountAmount + shippingFee));
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const remainingForFree = round2(Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal));

  const payLabel =
    payMethod === 'upi'
      ? kn
        ? 'ಪ್ರಾಯೋಗಿಕ UPI ಪೂರ್ವವೀಕ್ಷಣೆ'
        : 'Simulated UPI Preview'
      : payMethod === 'card'
      ? kn
        ? 'ಪ್ರಾಯೋಗಿಕ ಕಾರ್ಡ್ ಪೂರ್ವವೀಕ್ಷಣೆ'
        : 'Simulated Card Preview'
      : kn
      ? 'ಬಾಗಿಲಿಗೆ ಪಾವತಿ ಪೂರ್ವವೀಕ್ಷಣೆ'
      : 'Cash on Delivery Preview';

  const applyPromo = (overrideCode?: string) => {
    const code = (overrideCode ?? promoInput).trim().toUpperCase();
    setPromoInput(code);
    if (code === 'GOMBE10') {
      setAppliedPromo('GOMBE10');
      setPromoFeedback(kn ? '10% ಪ್ರದರ್ಶನ ರಿಯಾಯಿತಿ ಅನ್ವಯಿಸಲಾಗಿದೆ.' : '10% demo discount applied.');
    } else if (code === 'CHANNAPATNA') {
      setAppliedPromo('CHANNAPATNA');
      setPromoFeedback(kn ? 'ಉಚಿತ ಕರಕುಶಲ ಸಾಗಣೆ ಅನ್ವಯಿಸಲಾಗಿದೆ.' : 'Free craft parcel shipping applied.');
    } else if (!code) {
      setAppliedPromo('');
      setPromoFeedback(null);
    } else {
      setPromoFeedback(
        kn
          ? 'GOMBE10 (10% ರಿಯಾಯಿತಿ) ಅಥವಾ CHANNAPATNA (ಉಚಿತ ಸಾಗಣೆ) ಪ್ರಯತ್ನಿಸಿ.'
          : 'Try GOMBE10 (10% off) or CHANNAPATNA (free shipping).',
      );
    }
  };

  const resetAndClose = () => {
    setStep('bag');
    setOrderId(null);
    setErr(null);
    onClose();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setErr(null);
    if (!buyerName.trim() || !shippingCity.trim()) {
      setErr(kn ? 'ದಯವಿಟ್ಟು ಹೆಸರು ಮತ್ತು ನಗರ ನಮೂದಿಸಿ.' : 'Please enter recipient name and city.');
      return;
    }
    setSubmitting(true);
    try {
      const capturedTotal = totalAmount;
      const createdId = await onPlaceOrder({
        buyerName: buyerName.trim(),
        shippingCity: shippingCity.trim(),
        shippingAddress: shippingAddress.trim(),
        paymentMethodLabel: payLabel,
        promoCode: appliedPromo,
        discountAmount,
        shippingFee,
      });
      setLastTotal(capturedTotal);
      setOrderId(createdId);
      setStep('done');
    } catch (error) {
      setErr(error instanceof Error ? error.message : kn ? 'ಆರ್ಡರ್ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to place simulated order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1B1612]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('navCart')}
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md bg-[#FFFDF9] h-full flex flex-col border-l border-[#DFD5C5] shadow-2xl animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFD5C5] bg-[#F7F3EB]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#134739]/10 text-[#134739] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[#1B1612] leading-tight truncate">
                {step === 'checkout'
                  ? kn
                    ? 'ಪ್ರಾಯೋಗಿಕ ಚೆಕ್‌ಔಟ್'
                    : 'Simulated Checkout'
                  : step === 'done'
                  ? kn
                    ? 'ಆರ್ಡರ್ ರಸೀದಿ'
                    : 'Order Receipt'
                  : `${t('navCart')} · ${totalCount}`}
              </h2>
              <p className="text-[11px] text-[#5A4E42] truncate">
                {step === 'checkout'
                  ? kn
                    ? 'ನಿಜವಾದ ಪಾವತಿ ನಡೆಯುವುದಿಲ್ಲ'
                    : 'Preview flow — no real payment charged'
                  : kn
                  ? 'ನೇರವಾಗಿ ಕುಶಲಕರ್ಮಿಗಳಿಗೆ ನ್ಯಾಯಯುತ ಬೆಲೆ'
                  : '100% fair direct workshop pricing'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {step === 'bag' && items.length > 0 && (
              <button
                type="button"
                onClick={onClearBag}
                className="px-2.5 py-1.5 text-[11px] font-medium text-[#5A4E42] hover:text-[#A93F28] rounded-md cursor-pointer"
              >
                {kn ? 'ಖಾಲಿ ಮಾಡಿ' : 'Clear'}
              </button>
            )}
            <button
              type="button"
              onClick={resetAndClose}
              aria-label={kn ? 'ಚೀಲ ಮುಚ್ಚಿ' : 'Close bag'}
              className="p-2 text-[#5A4E42] hover:text-[#1B1612] rounded-lg hover:bg-[#EEE7D9] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Free Shipping Progress */}
        {step === 'bag' && items.length > 0 && (
          <div className="px-6 py-3 bg-[#FFFDF9] border-b border-[#DFD5C5] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#5A4E42]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#134739]" />
                {remainingForFree === 0
                  ? kn
                    ? 'ಉಚಿತ ಕರಕುಶಲ ಸಾಗಣೆ ಅನ್‌ಲಾಕ್ ಆಗಿದೆ!'
                    : 'Free craft parcel shipping unlocked'
                  : kn
                  ? `ಉಚಿತ ಸಾಗಣೆಗೆ ಇನ್ನೂ ${formatINR(remainingForFree)} ಸೇರಿಸಿ`
                  : `Add ${formatINR(remainingForFree)} more for free shipping`}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#134739]">{progressPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EEE7D9] overflow-hidden">
              <div
                className="h-full bg-[#134739] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {step === 'done' && orderId ? (
            <div className="py-10 text-center space-y-4 animate-fade-up">
              <CheckCircle2 className="w-12 h-12 text-[#134739] mx-auto" />
              <div className="space-y-1">
                <h3 className="font-display text-2xl text-[#1B1612]">
                  {kn ? 'ಪ್ರಾಯೋಗಿಕ ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Order Placed Successfully'}
                </h3>
                <p className="text-sm text-[#5A4E42]">
                  {kn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ:' : 'Reference:'}{' '}
                  <span className="font-mono font-semibold text-[#1B1612]">{orderId}</span>
                </p>
              </div>
              <div className="bg-[#F7F3EB] border border-[#DFD5C5] rounded-xl p-4 text-left text-xs space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-[#5A4E42]">{t('total')}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#1B1612]">
                    {formatINR(lastTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A4E42]">{kn ? 'ಪಾವತಿ ವಿಧಾನ' : 'Payment Mode'}</span>
                  <span className="font-medium text-[#1B1612]">{payLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A4E42]">{kn ? 'ತಲುಪುವ ಸ್ಥಳ' : 'Destination'}</span>
                  <span className="font-medium text-[#1B1612]">{shippingCity}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A4E42]">{kn ? 'ಅಂದಾಜು ರವಾನೆ' : 'Estimated Dispatch'}</span>
                  <span className="font-medium text-[#134739]">
                    {kn ? '3–5 ಕಾರ್ಯ ದಿನಗಳು (ಡೆಮೊ)' : '3–5 working days (demo)'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#5A4E42] max-w-xs mx-auto leading-relaxed">
                {t('simulatedCheckoutNote')}
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-6 py-2.5 text-xs font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] cursor-pointer"
              >
                {t('continueExploring')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <svg viewBox="0 0 64 64" className="w-14 h-14 mx-auto opacity-85 animate-float-slow" aria-hidden="true">
                <circle cx="32" cy="32" r="26" fill="#EEE7D9" stroke="#DFD5C5" />
                <circle cx="32" cy="32" r="16" fill="none" stroke="#B57612" strokeWidth="3.5" />
                <circle cx="32" cy="32" r="7" fill="#134739" />
                <circle cx="32" cy="32" r="2.5" fill="#A93F28" />
              </svg>
              <p className="text-sm text-[#5A4E42] max-w-xs mx-auto">{t('bagEmpty')}</p>
            </div>
          ) : step === 'bag' ? (
            <>
              <ul className="divide-y divide-[#EEE7D9]">
                {items.map((item) => (
                  <li key={item.productId} className="py-4 flex gap-3.5">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-20 h-20 object-cover rounded-lg border border-[#DFD5C5] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1B1612] truncate">{item.productName}</p>
                      <p className="text-xs text-[#5A4E42] mt-0.5 truncate">
                        {item.artisanName} · <span className="font-mono tabular-nums">{formatINR(item.unitPrice)}</span>
                      </p>
                      <div className="flex items-center justify-between mt-3 gap-2">
                        <div className="inline-flex items-center rounded-lg border border-[#134739] bg-[#134739] text-white h-8 px-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            aria-label={kn ? 'ಪ್ರಮಾಣ ಕಡಿಮೆ ಮಾಡಿ' : 'Decrease quantity'}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-white/15 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono font-semibold tabular-nums min-w-[2rem] text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            aria-label={kn ? 'ಪ್ರಮಾಣ ಹೆಚ್ಚಿಸಿ' : 'Increase quantity'}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-white/15 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-mono tabular-nums font-semibold text-[#1B1612]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 mt-2.5 text-[11px] text-[#5A4E42]">
                        <button
                          type="button"
                          onClick={() => onMoveToWishlist(item.productId)}
                          className="inline-flex items-center gap-1 hover:text-[#134739] cursor-pointer"
                        >
                          <Heart className="w-3 h-3" />
                          {t('saveForLater')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item.productId)}
                          className="inline-flex items-center gap-1 hover:text-[#A93F28] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          {t('remove')}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Promo Code Box */}
              <div className="pt-4 border-t border-[#DFD5C5] space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder={kn ? 'ಪ್ರೋಮೋ ಕೋಡ್ (GOMBE10)' : 'Promo code (e.g., GOMBE10)'}
                    className="flex-1 px-3 py-2 text-xs font-mono uppercase bg-white border border-[#DFD5C5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                  />
                  <button
                    type="button"
                    onClick={() => applyPromo()}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#EEE7D9] text-[#1B1612] rounded-lg hover:bg-[#E1D7C4] cursor-pointer"
                  >
                    {t('apply')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => applyPromo('GOMBE10')}
                    className="text-[#134739] font-medium hover:underline cursor-pointer"
                  >
                    Use GOMBE10 (10% off)
                  </button>
                  <span className="text-[#CFC3AF]">·</span>
                  <button
                    type="button"
                    onClick={() => applyPromo('CHANNAPATNA')}
                    className="text-[#134739] font-medium hover:underline cursor-pointer"
                  >
                    Use CHANNAPATNA (free ship)
                  </button>
                </div>
                {promoFeedback && <p className="text-[11px] text-[#134739] font-medium">{promoFeedback}</p>}
              </div>
            </>
          ) : (
            <form id="sim-checkout-form" onSubmit={handleCheckout} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#F7F3EB] border border-[#DFD5C5] text-xs text-[#5A4E42] leading-relaxed">
                {t('simulatedCheckoutNote')}
              </div>
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#1B1612]">
                  {kn ? 'ತಲುಪಿಸುವ ವಿವರಗಳು' : 'Delivery Details'}
                </p>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder={user?.displayName || (kn ? 'ಸ್ವೀಕರಿಸುವವರ ಹೆಸರು' : 'Recipient full name')}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/30"
                />
                <input
                  type="text"
                  required
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder={kn ? 'ನಗರ' : 'City'}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/30"
                />
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder={kn ? 'ಬೀದಿ, ಪ್ರದೇಶ, ಪಿನ್ ಕೋಡ್ (ಐಚ್ಛಿಕ)' : 'Street, area, PIN code (optional)'}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/30"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[#DFD5C5]">
                <p className="text-xs font-semibold text-[#1B1612]">
                  {kn ? 'ಪ್ರಾಯೋಗಿಕ ಪಾವತಿ ವಿಧಾನ' : 'Simulated Payment Option'}
                </p>
                {([
                  [
                    'upi',
                    kn ? 'UPI / QR ಪೂರ್ವವೀಕ್ಷಣೆ' : 'UPI / QR Instant Preview',
                    kn ? 'ಯಾವುದೇ ಬ್ಯಾಂಕ್ ಅಪ್ಲಿಕೇಶನ್ ತೆರೆಯುವುದಿಲ್ಲ' : 'No bank app opened',
                    Smartphone,
                  ],
                  [
                    'card',
                    kn ? 'ಡೆಬಿಟ್ / ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಪೂರ್ವವೀಕ್ಷಣೆ' : 'Debit / Credit Card Preview',
                    kn ? 'ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ' : 'No card numbers collected',
                    CreditCard,
                  ],
                  [
                    'cod',
                    kn ? 'ಬಾಗಿಲಿಗೆ ಪಾವತಿ (COD ಡೆಮೊ)' : 'Cash on Delivery Preview',
                    kn ? 'ತಲುಪಿದಾಗ ಪಾವತಿ (ಪ್ರದರ್ಶನ)' : 'Demo artisan handover flow',
                    Truck,
                  ],
                ] as const).map(([key, title, sub, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPayMethod(key)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      payMethod === key
                        ? 'border-[#134739] bg-[#134739]/6'
                        : 'border-[#DFD5C5] bg-white hover:bg-[#F7F3EB]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#134739] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1B1612]">{title}</p>
                      <p className="text-[11px] text-[#5A4E42]">{sub}</p>
                    </div>
                  </button>
                ))}
              </div>

              {err && <p className="text-xs text-[#A93F28] font-medium">{err}</p>}
            </form>
          )}
        </div>

        {/* Footer Totals & CTA */}
        {step !== 'done' && items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#DFD5C5] bg-[#F7F3EB] space-y-2 text-xs">
            <div className="flex justify-between text-[#5A4E42]">
              <span>{t('subtotal')}</span>
              <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#134739] font-medium">
                <span>{t('discount')} ({appliedPromo})</span>
                <span className="font-mono tabular-nums">−{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5A4E42]">
              <span>{t('shipping')}</span>
              <span className="font-mono tabular-nums">
                {shippingFee === 0 ? t('free') : formatINR(shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-[#1B1612] pt-2 border-t border-[#DFD5C5]">
              <span>{t('total')}</span>
              <span className="font-mono tabular-nums">{formatINR(totalAmount)}</span>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onOpenAuth();
                    return;
                  }
                  setBuyerName(user.displayName);
                  setShippingCity(user.city || 'Bengaluru');
                  setStep('checkout');
                }}
                className="w-full mt-2 py-3 px-4 rounded-lg bg-[#134739] text-white text-sm font-semibold hover:bg-[#0D352A] transition-colors cursor-pointer"
              >
                {user ? t('proceedCheckout') : t('signInToCheckout')}
              </button>
            ) : (
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 text-xs font-medium bg-white border border-[#DFD5C5] rounded-lg hover:bg-[#EEE7D9] cursor-pointer"
                >
                  {t('back')}
                </button>
                <button
                  type="submit"
                  form="sim-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-lg bg-[#134739] text-white text-sm font-semibold hover:bg-[#0D352A] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? t('loading') : t('placeSimulatedOrder')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
