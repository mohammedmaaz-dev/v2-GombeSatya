import { ArrowLeft, MapPin, ShieldCheck } from 'lucide-react';
import type { ArtisanProfile, Language, Product } from '../types/domain';
import { localizeCategory, localizeText, STATUS_LABELS, useT } from '../lib/i18n';
import { formatINR } from '../lib/format';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';

interface StorefrontViewProps {
  lang: Language;
  artisan: ArtisanProfile;
  products: Product[];
  getCartQty: (productId: string) => number;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product) => void;
  onUpdateCartQty: (product: Product, delta: number) => void;
}

export function StorefrontView({
  lang,
  artisan,
  products,
  getCartQty,
  onBack,
  onSelectProduct,
  onAddToBag,
  onUpdateCartQty,
}: StorefrontViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const statusLabel = STATUS_LABELS[artisan.verificationStatus]?.[lang] ?? artisan.verificationStatus;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5A4E42] hover:text-[#1B1612] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {kn ? 'ಎಲ್ಲಾ ಕುಶಲಕರ್ಮಿಗಳು' : 'All Artisans'}
      </button>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-hidden">
        <div className="lg:col-span-5 bg-[#EEE7D9] min-h-[300px]">
          <SafeImage
            src={artisan.photoUrl}
            alt={localizeText(lang, artisan.name, artisan.nameKn)}
            className="w-full h-full object-cover object-top"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
          <p className="text-xs font-medium text-[#5A4E42]">
            {statusLabel} · {artisan.yearsExperience} {kn ? 'ವರ್ಷಗಳ ಅನುಭವ' : 'years experience'}
            {artisan.isDemoData ? ` · ${t('demoNotice')}` : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1B1612]">
            {localizeText(lang, artisan.name, artisan.nameKn)}
          </h1>
          <p className="text-sm font-semibold text-[#1B1612] flex flex-wrap items-center gap-1.5">
            {localizeText(lang, artisan.workshopName, artisan.workshopNameKn)}
            <span className="text-[#5A4E42] font-normal">·</span>
            <MapPin className="w-3.5 h-3.5 text-[#134739]" />
            <span className="text-[#5A4E42] font-normal">{artisan.location}</span>
          </p>
          <p className="text-sm text-[#5A4E42] leading-relaxed">
            {localizeText(lang, artisan.bio, artisan.bioKn)}
          </p>
          {artisan.skills && artisan.skills.length > 0 && (
            <p className="text-xs text-[#1B1612]">
              <span className="text-[#5A4E42]">{kn ? 'ಕೌಶಲ್ಯಗಳು: ' : 'Techniques: '}</span>
              {artisan.skills.join(' · ')}
            </p>
          )}
          <div className="pt-3 border-t border-[#DFD5C5] flex items-start gap-2 text-xs text-[#5A4E42]">
            <ShieldCheck className="w-4 h-4 text-[#134739] shrink-0 mt-0.5" />
            <span>{artisan.giClaimNote || t('giDisclaimer')}</span>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="font-display text-2xl text-[#1B1612]">
          {kn ? 'ಮಳಿಗೆಯ ಉತ್ಪನ್ನಗಳು' : 'Storefront Catalogue'} ·{' '}
          <span className="font-mono text-lg tabular-nums">{products.length}</span>
        </h2>

        {products.length === 0 ? (
          <p className="text-sm text-[#5A4E42]">
            {kn ? 'ಈ ಕುಶಲಕರ್ಮಿಯು ಇನ್ನೂ ಉತ್ಪನ್ನಗಳನ್ನು ಪ್ರಕಟಿಸಿಲ್ಲ.' : 'This workshop has no published listings yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const available = Math.max(0, product.stock - product.reservedStock);
              return (
                <article
                  key={product.id}
                  className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="aspect-[4/3] bg-[#EEE7D9] block w-full cursor-pointer"
                  >
                    <SafeImage
                      src={product.imageUrl}
                      alt={localizeText(lang, product.name, product.nameKn)}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="p-4 flex flex-col flex-1">
                    <p className="text-xs text-[#5A4E42]">{localizeCategory(lang, product.category)}</p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left text-base font-semibold text-[#1B1612] mt-1 hover:text-[#134739] cursor-pointer"
                    >
                      {localizeText(lang, product.name, product.nameKn)}
                    </button>
                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#EEE7D9]">
                      <span className="font-mono text-sm font-bold tabular-nums text-[#1B1612]">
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
        )}
      </section>
    </div>
  );
}
