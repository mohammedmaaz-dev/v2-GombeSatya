import { useMemo, useState } from 'react';
import { Heart, Search } from 'lucide-react';
import type { ArtisanProfile, Language, Product } from '../types/domain';
import { CATEGORIES, localizeCategory, localizeText, useT } from '../lib/i18n';
import { formatINR } from '../lib/format';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';

interface MarketplaceViewProps {
  lang: Language;
  products: Product[];
  artisans: ArtisanProfile[];
  initialSearch: string;
  wishlistIds: Set<string>;
  getCartQty: (productId: string) => number;
  onSelectProduct: (product: Product) => void;
  onSelectArtisan: (artisan: ArtisanProfile) => void;
  onAddToBag: (product: Product) => void;
  onUpdateCartQty: (product: Product, delta: number) => void;
  onToggleWishlist: (productId: string) => void;
}

export function MarketplaceView({
  lang,
  products,
  artisans,
  initialSearch,
  wishlistIds,
  getCartQty,
  onSelectProduct,
  onSelectArtisan,
  onAddToBag,
  onUpdateCartQty,
  onToggleWishlist,
}: MarketplaceViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isPublished) return false;
      if (category !== 'All') {
        if (category === 'Others') {
          const standardSet = new Set(CATEGORIES.filter((c) => c !== 'All' && c !== 'Others') as readonly string[]);
          const isOther = p.category === 'Others' || p.category.startsWith('Others:') || !standardSet.has(p.category);
          if (!isOther) return false;
        } else if (p.category !== category) {
          return false;
        }
      }
      if (!q) return true;
      const artisan = artisans.find((a) => a.id === p.artisanId);
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameKn ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.passportId.toLowerCase().includes(q) ||
        (artisan?.name.toLowerCase().includes(q) ?? false)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.sellingPrice - b.sellingPrice);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.sellingPrice - a.sellingPrice);
    return list;
  }, [products, artisans, search, category, sortBy]);

  return (
    <div className="pb-16">
      {/* Sunlit Editorial Header inspired by Explore Channapatna Toys screenshot */}
      <section className="catalog-sunlit-bg border-b border-[#E2D4BA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8 sm:pt-14 sm:pb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 animate-fade-up">
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B33B22]">
              {kn ? 'ನೇರ ಕುಶಲಕರ್ಮಿ ಸಂಗ್ರಹ' : 'The Collection'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[#1E1711] tracking-tight">
              {kn ? 'ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore Channapatna Toys'}
            </h1>
            <p className="text-sm sm:text-base text-[#5D5044] max-w-2xl leading-relaxed">
              {kn
                ? 'ಪ್ರತಿ ಗೊಂಬೆಯು ನೈಜ ಆಲೆ ಮರ, ನೈಸರ್ಗಿಕ ಅರಗು, QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಮತ್ತು ಕುಶಲಕರ್ಮಿಗೆ ನ್ಯಾಯಯುತ ಬೆಲೆಯೊಂದಿಗೆ ಬರುತ್ತದೆ.'
                : `${products.filter((p) => p.isPublished).length} handmade wooden toys from Karnataka's toy town — each listing its material, QR Craft Passport, and the fair price that keeps the craft alive.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#5D5044] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('heroSearchPlaceholder')}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FFFDF8] border border-[#D8C7A8] rounded-full focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
              aria-label={kn ? 'ವಿಂಗಡಿಸಿ' : 'Sort products'}
              className="px-4 py-2.5 text-sm bg-[#FFFDF8] border border-[#D8C7A8] rounded-full focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
            >
              <option value="featured">{t('sortFeatured')}</option>
              <option value="price-asc">{t('sortLowHigh')}</option>
              <option value="price-desc">{t('sortHighLow')}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Scrollable Category Pill Strip */}
      <div className="border-b border-[#E2D4BA] bg-[#FAF4E8]/95 sticky top-16 z-20 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center gap-2 overflow-x-auto" role="tablist" aria-label={kn ? 'ವರ್ಗದ ಪ್ರಕಾರ' : 'Filter by category'}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                category === cat
                  ? 'bg-[#1E1711] border-[#1E1711] text-white shadow-sm'
                  : 'bg-[#FFFDF8] border-[#DFD2B8] text-[#4D3F32] hover:bg-[#F0E6D2]'
              }`}
            >
              {localizeCategory(lang, cat)}
            </button>
          ))}
          <span className="ml-auto pl-3 text-xs font-mono tabular-nums text-[#5D5044] whitespace-nowrap shrink-0">
            {filtered.length} / {products.filter((p) => p.isPublished).length}
          </span>
        </div>
      </div>

      {/* Product Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {filtered.length === 0 ? (
          <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl py-16 px-6 text-center space-y-3">
            <p className="text-sm text-[#5D5044]">{t('emptyProducts')}</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
              }}
              className="px-5 py-2 text-xs font-semibold bg-[#134739] text-white rounded-full cursor-pointer"
            >
              {t('resetInputs')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((product) => {
              const artisan = artisans.find((a) => a.id === product.artisanId);
              const saved = wishlistIds.has(product.id);
              const available = Math.max(0, product.stock - product.reservedStock);
              const qty = getCartQty(product.id);
              return (
                <article
                  key={product.id}
                  className="card-lift group bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3.6] bg-[#F0E6D2] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="w-full h-full block cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={localizeText(lang, product.name, product.nameKn)}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </button>
                    <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#E8B130] text-[#1E1711] text-[10px] font-bold uppercase tracking-wider shadow-sm">
                      {localizeCategory(lang, product.category)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={saved ? (kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿಯಿಂದ ತೆಗೆಯಿರಿ' : 'Remove from wishlist') : (kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿಗೆ ಸೇರಿಸಿ' : 'Save to wishlist')}
                      className="absolute top-3 right-3 p-2 rounded-full bg-[#FFFDF8]/95 border border-[#E2D4BA] text-[#1E1711] hover:text-[#B33B22] transition-colors cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${saved ? 'fill-[#B33B22] text-[#B33B22]' : ''}`} />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 flex flex-col flex-1 gap-1.5">
                    <p className="text-[11px] font-medium">
                      <span
                        className={
                          available === 0
                            ? 'text-[#B33B22]'
                            : available <= 3
                              ? 'text-[#C27E14]'
                              : 'text-[#134739]'
                        }
                      >
                        {available > 0 ? `${available} ${t('inStock')}` : t('outOfStock')}
                      </span>
                      {product.isDemoData ? <span className="text-[#5D5044]"> · {t('demoNotice')}</span> : null}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left font-display text-lg text-[#1E1711] leading-snug hover:text-[#B33B22] cursor-pointer"
                    >
                      {localizeText(lang, product.name, product.nameKn)}
                    </button>
                    {artisan && (
                      <button
                        type="button"
                        onClick={() => onSelectArtisan(artisan)}
                        className="text-left text-xs text-[#5D5044] hover:text-[#134739] hover:underline cursor-pointer truncate"
                      >
                        {localizeText(lang, artisan.name, artisan.nameKn)}
                      </button>
                    )}
                    <div className="mt-auto pt-3.5 flex items-center justify-between gap-2 border-t border-[#F0E6D2]">
                      <span className="font-mono text-base font-bold tabular-nums text-[#134739]">
                        {formatINR(product.sellingPrice)}
                      </span>
                      <CartStepperButton
                        lang={lang}
                        quantity={qty}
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
        )}
      </div>
    </div>
  );
}
