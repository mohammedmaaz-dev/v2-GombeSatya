import { useMemo, useState } from 'react';
import { ArrowLeft, Heart, MessageSquareReply, QrCode, ShieldCheck, Star, Volume2, VolumeX } from 'lucide-react';
import type { ArtisanProfile, Language, Product, Review, UserProfile } from '../types/domain';
import { localizeCategory, localizeText, STATUS_LABELS, useT } from '../lib/i18n';
import { formatINR } from '../lib/format';
import { speakText, stopSpeaking } from '../lib/accessibility';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';

interface ProductDetailViewProps {
  lang: Language;
  product: Product;
  artisan: ArtisanProfile | undefined;
  reviews: Review[];
  isWishlisted: boolean;
  cartQty: number;
  user: UserProfile | null;
  onBack: () => void;
  onAddToBag: (product: Product) => void;
  onUpdateCartQty: (product: Product, delta: number) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenPassport: (passportId: string) => void;
  onSelectArtisan: (artisan: ArtisanProfile) => void;
  onSubmitReview: (productId: string, artisanId: string, rating: number, comment: string) => Promise<void>;
  onReplyReview?: (reviewId: string, reply: string) => Promise<void>;
  onOpenAuth: () => void;
}

export function ProductDetailView({
  lang,
  product,
  artisan,
  reviews,
  isWishlisted,
  cartQty,
  user,
  onBack,
  onAddToBag,
  onUpdateCartQty,
  onToggleWishlist,
  onOpenPassport,
  onSelectArtisan,
  onSubmitReview,
  onReplyReview,
  onOpenAuth,
}: ProductDetailViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const available = Math.max(0, product.stock - product.reservedStock);
  const statusLabel = STATUS_LABELS[product.verificationStatus || 'submitted']?.[lang] ?? 'Submitted';
  const title = localizeText(lang, product.name, product.nameKn);
  const description = localizeText(lang, product.description, product.descriptionKn);

  const canReply = Boolean(
    onReplyReview &&
      user &&
      (user.role === 'admin' || (artisan && artisan.ownerId === user.uid)),
  );

  const ratingStats = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    if (reviews.length === 0) return { avg: 0, counts };
    let sum = 0;
    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[clamped] += 1;
      sum += r.rating;
    }
    return { avg: sum / reviews.length, counts };
  }, [reviews]);

  const handleReadAloud = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const text = `${title}. ${formatINR(product.sellingPrice)}. ${description}`;
    speakText(text, lang, () => setIsSpeaking(false));
    setIsSpeaking(true);
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!comment.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmitReview(product.id, product.artisanId, rating, comment.trim());
      setComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (reviewId: string) => {
    if (!onReplyReview || !replyDraft.trim()) return;
    setReplyBusy(true);
    setReplyError(null);
    try {
      await onReplyReview(reviewId, replyDraft.trim());
      setReplyingTo(null);
      setReplyDraft('');
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Unable to save reply.');
    } finally {
      setReplyBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5D5044] hover:text-[#1E1711] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {kn ? 'ಮಾರುಕಟ್ಟೆಗೆ ಹಿಂದಿರುಗಿ' : 'Back to Marketplace'}
        </button>
        <button
          type="button"
          onClick={handleReadAloud}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E2D4BA] bg-[#FFFDF8] text-xs font-semibold text-[#1E1711] hover:bg-[#F0E6D2] cursor-pointer"
        >
          {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-[#B33B22]" /> : <Volume2 className="w-3.5 h-3.5 text-[#134739]" />}
          {isSpeaking ? t('stopAudio') : t('readAloud')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7">
          <div className="aspect-[4/3] bg-[#F0E6D2] border border-[#E2D4BA] rounded-3xl overflow-hidden shadow-sm">
            <SafeImage src={product.imageUrl} alt={title} className="w-full h-full object-cover" />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24 shadow-sm">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#F5B82E] text-[#1E1711] text-[10px] font-bold uppercase tracking-wider">
              {localizeCategory(lang, product.category)}
            </span>
            <h1 className="font-display text-3xl text-[#1E1711] mt-3 leading-tight">{title}</h1>
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <p className="font-mono text-2xl font-bold tabular-nums text-[#134739]">
                {formatINR(product.sellingPrice)}
              </p>
              {reviews.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF4E8] border border-[#E2D4BA] text-xs font-semibold text-[#1E1711]">
                  <Star className="w-3.5 h-3.5 fill-[#C27E14] text-[#C27E14]" />
                  {ratingStats.avg.toFixed(1)} ({reviews.length})
                </span>
              )}
            </div>
            <p
              className={`text-xs mt-1.5 font-medium ${
                available === 0 ? 'text-[#B33B22]' : available <= 3 ? 'text-[#C27E14]' : 'text-[#134739]'
              }`}
            >
              {available > 0
                ? `${available} ${kn ? 'ದಾಸ್ತಾನು ಲಭ್ಯವಿವೆ' : 'units left in stock'}`
                : t('outOfStock')}
              <span className="text-[#5D5044] font-normal">
                {' '}· {statusLabel}
                {product.isDemoData ? ` · ${t('demoNotice')}` : ''}
              </span>
            </p>
          </div>

          <p className="text-sm text-[#5D5044] leading-relaxed">{description}</p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2D4BA] text-xs">
            <div>
              <dt className="text-[#5D5044] mb-0.5">{kn ? 'ವಸ್ತುಗಳು' : 'Materials'}</dt>
              <dd className="text-[#1E1711] font-medium">{product.material}</dd>
            </div>
            <div>
              <dt className="text-[#5D5044] mb-0.5">{kn ? 'ಅಳತೆ' : 'Dimensions'}</dt>
              <dd className="text-[#1E1711] font-medium">{product.dimensions}</dd>
            </div>
          </dl>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex-1">
              <CartStepperButton
                lang={lang}
                quantity={cartQty}
                maxStock={available}
                productName={title}
                size="lg"
                onAdd={() => onAddToBag(product)}
                onUpdateQty={(delta) => onUpdateCartQty(product, delta)}
              />
            </div>
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ ಬದಲಾಯಿಸಿ' : 'Toggle wishlist'}
              className="p-3 rounded-xl border border-[#E2D4BA] hover:bg-[#F0E6D2] transition-colors cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#B33B22] text-[#B33B22]' : 'text-[#1E1711]'}`} />
            </button>
          </div>

          <div className="pt-4 border-t border-[#E2D4BA] space-y-3">
            <button
              type="button"
              onClick={() => onOpenPassport(product.passportId)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#1E1711] bg-[#FAF4E8] border border-[#E2D4BA] rounded-xl hover:bg-[#F0E6D2] transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#134739]" />
              {t('viewPassport')} · {product.passportId}
            </button>

            {artisan && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-[#E2D4BA] shrink-0 bg-[#F0E6D2]">
                    <SafeImage
                      src={artisan.photoUrl}
                      alt={localizeText(lang, artisan.name, artisan.nameKn)}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#5D5044]">{kn ? 'ಕುಶಲಕರ್ಮಿ' : 'Crafted by'}</p>
                    <p className="text-sm font-semibold text-[#1E1711] truncate">
                      {localizeText(lang, artisan.name, artisan.nameKn)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectArtisan(artisan)}
                  className="text-xs font-semibold text-[#B33B22] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {t('viewStorefront')} →
                </button>
              </div>
            )}

            <p className="text-[11px] text-[#5D5044] flex items-start gap-1.5 leading-snug pt-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#134739] mt-0.5" />
              {t('giDisclaimer')}
            </p>
          </div>
        </div>
      </div>

      {/* Reviews & Workshop Replies Section */}
      <section className="max-w-4xl space-y-6 pt-8 border-t border-[#E2D4BA]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B33B22]">
              {kn ? 'ಸಮುದಾಯದ ಅಭಿಪ್ರಾಯ' : 'Community Voices'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#1E1711] mt-1">
              {kn ? 'ಗ್ರಾಹಕರ ವಿಮರ್ಶೆಗಳು ಮತ್ತು ಕಾಮೆಂಟ್‌ಗಳು' : 'Buyer Reviews & Comments'}
            </h2>
          </div>
          {reviews.length > 0 && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#FFFDF8] border border-[#E2D4BA]">
              <Star className="w-5 h-5 fill-[#C27E14] text-[#C27E14]" />
              <span className="font-mono text-xl font-bold tabular-nums text-[#1E1711]">
                {ratingStats.avg.toFixed(1)}
              </span>
              <span className="text-xs text-[#5D5044]">
                / 5 · {reviews.length} {kn ? 'ವಿಮರ್ಶೆ' : reviews.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Rating breakdown */}
          <div className="md:col-span-5 bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 space-y-3">
            <p className="text-xs font-semibold text-[#1E1711]">
              {kn ? 'ರೇಟಿಂಗ್ ವಿಂಗಡಣೆ' : 'Rating Breakdown'}
            </p>
            <div className="space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingStats.counts[star] ?? 0;
                const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 inline-flex items-center gap-0.5 font-mono text-[#1E1711]">
                      {star}
                      <Star className="w-3 h-3 fill-[#C27E14] text-[#C27E14]" />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#F0E6D2] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C27E14] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono tabular-nums text-[#5D5044]">{count}</span>
                  </div>
                );
              })}
            </div>
            {canReply && (
              <p className="text-[11px] text-[#134739] bg-[#134739]/8 border border-[#134739]/20 rounded-xl px-3 py-2">
                {kn
                  ? 'ನೀವು ಕಾರ್ಯಾಗಾರ ಅಥವಾ ನಿರ್ವಾಹಕರಾಗಿ ಯಾವುದೇ ವಿಮರ್ಶೆಗೆ ಉತ್ತರಿಸಬಹುದು.'
                  : 'You can post an official workshop reply under any comment below.'}
              </p>
            )}
          </div>

          {/* Review composer */}
          <form onSubmit={handleReview} className="md:col-span-7 bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#1E1711]">
                {kn ? 'ನಿಮ್ಮ ರೇಟಿಂಗ್' : 'Your Rating'}
              </label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    aria-label={`${num} stars`}
                    className="p-1 cursor-pointer hover:scale-110 transition-transform"
                  >
                    <Star className={`w-5 h-5 ${num <= rating ? 'fill-[#C27E14] text-[#C27E14]' : 'text-[#E2D4BA]'}`} />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                kn
                  ? 'ಗೊಂಬೆಯ ಗುಣಮಟ್ಟ, ಬಣ್ಣ ಮತ್ತು ಕುಶಲಕಲೆಯ ಬಗ್ಗೆ ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ಬರೆಯಿರಿ...'
                  : 'Share thoughts on wood finish, natural lacquer tones, packaging, or gifting...'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#B33B22]/25"
            />
            {error && <p className="text-xs text-[#B33B22]">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold bg-[#B33B22] text-white rounded-full hover:bg-[#96301B] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {user ? (submitting ? t('loading') : kn ? 'ಕಾಮೆಂಟ್ ಸಲ್ಲಿಸಿ' : 'Post Comment') : t('navSignIn')}
            </button>
          </form>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-8 text-center text-sm text-[#5D5044]">
            {kn
              ? 'ಈ ಉತ್ಪನ್ನಕ್ಕೆ ಇನ್ನೂ ವಿಮರ್ಶೆಗಳಿಲ್ಲ. ಮೊದಲ ಕಾಮೆಂಟ್ ನಿಮ್ಮದಾಗಲಿ!'
              : 'No buyer comments yet. Be the first to review this handcrafted piece.'}
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-[#1E1711] text-[#FAF4E8] text-xs font-semibold flex items-center justify-center">
                      {rev.authorName.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#1E1711]">{rev.authorName}</p>
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating ? 'fill-[#C27E14] text-[#C27E14]' : 'text-[#E2D4BA]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  {canReply && replyingTo !== rev.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(rev.id);
                        setReplyDraft(rev.artisanReply || '');
                        setReplyError(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
                    >
                      <MessageSquareReply className="w-3.5 h-3.5" />
                      {rev.artisanReply ? (kn ? 'ಉತ್ತರ ಬದಲಿಸಿ' : 'Edit Reply') : kn ? 'ಉತ್ತರಿಸಿ' : 'Reply'}
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#3E332A] leading-relaxed">{rev.comment}</p>

                {rev.artisanReply && replyingTo !== rev.id && (
                  <div className="ml-4 sm:ml-8 pl-4 border-l-2 border-[#134739] bg-[#FAF4E8] rounded-r-xl py-3 pr-4 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#134739]">
                      {rev.artisanReplyAuthor || (kn ? 'ಕುಶಲಕರ್ಮಿ ಕಾರ್ಯಾಗಾರ' : 'Workshop Reply')}
                    </p>
                    <p className="text-xs sm:text-sm text-[#1E1711] leading-relaxed">{rev.artisanReply}</p>
                  </div>
                )}

                {canReply && replyingTo === rev.id && (
                  <div className="ml-4 sm:ml-8 bg-[#FAF4E8] border border-[#E2D4BA] rounded-xl p-3.5 space-y-2.5">
                    <textarea
                      rows={2}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={
                        kn
                          ? 'ಗ್ರಾಹಕರ ಅಭಿಪ್ರಾಯಕ್ಕೆ ಧನ್ಯವಾದ ಅಥವಾ ಮಾಹಿತಿ ಬರೆಯಿರಿ...'
                          : 'Thank the buyer or share a care tip from the workshop...'
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                    />
                    {replyError && <p className="text-xs text-[#B33B22]">{replyError}</p>}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={replyBusy || !replyDraft.trim()}
                        onClick={() => void handleReplySubmit(rev.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[#134739] text-white rounded-full hover:bg-[#0D352A] disabled:opacity-50 cursor-pointer"
                      >
                        {replyBusy ? t('loading') : kn ? 'ಉತ್ತರ ಉಳಿಸಿ' : 'Post Reply'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyDraft('');
                          setReplyError(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-[#5D5044] hover:text-[#1E1711] cursor-pointer"
                      >
                        {kn ? 'ರದ್ದು' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

