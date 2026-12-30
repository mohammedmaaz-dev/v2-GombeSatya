import { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { Language, MarketObservation, UserProfile } from '../types/domain';
import { CATEGORIES, localizeCategory, STATUS_LABELS, useT } from '../lib/i18n';
import { formatINR } from '../lib/format';

interface MarketIntelligenceViewProps {
  lang: Language;
  user: UserProfile | null;
  observations: MarketObservation[];
  onAddObservation: (obs: Omit<MarketObservation, 'id' | 'submittedBy' | 'provenance'>) => Promise<void>;
  onOpenAuth: () => void;
}

export function MarketIntelligenceView({
  lang,
  user,
  observations,
  onAddObservation,
  onOpenAuth,
}: MarketIntelligenceViewProps) {
  const t = useT(lang);
  const kn = lang === 'kn';
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Nesting Dolls');
  const [material, setMaterial] = useState('Aale Mara & natural lac');
  const [dimensions, setDimensions] = useState('');
  const [observedPrice, setObservedPrice] = useState('');
  const [priceType, setPriceType] = useState<'wholesale' | 'retail'>('retail');
  const [location, setLocation] = useState('Channapatna');
  const [source, setSource] = useState('Workshop field survey');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      observations.filter((o) => (selectedCategory === 'All' ? true : o.category === selectedCategory)),
    [observations, selectedCategory],
  );

  const chartData = useMemo(() => {
    const map = new Map<string, { name: string; wholesaleSum: number; wCount: number; retailSum: number; rCount: number }>();
    for (const obs of filtered) {
      const key = obs.productName.toLowerCase();
      const entry = map.get(key) || {
        name: obs.productName,
        wholesaleSum: 0,
        wCount: 0,
        retailSum: 0,
        rCount: 0,
      };
      if (obs.priceType === 'wholesale') {
        entry.wholesaleSum += obs.observedPrice;
        entry.wCount += 1;
      } else {
        entry.retailSum += obs.observedPrice;
        entry.rCount += 1;
      }
      map.set(key, entry);
    }
    return Array.from(map.values()).map((e) => ({
      name: e.name.length > 22 ? `${e.name.slice(0, 20)}…` : e.name,
      [kn ? 'ಸಗಟು' : 'Wholesale']: e.wCount ? Math.round((e.wholesaleSum / e.wCount) * 100) / 100 : 0,
      [kn ? 'ಚಿಲ್ಲರೆ' : 'Retail']: e.rCount ? Math.round((e.retailSum / e.rCount) * 100) / 100 : 0,
    }));
  }, [filtered, kn]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    const price = Number(observedPrice);
    if (!productName.trim() || !Number.isFinite(price) || price <= 0) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      await onAddObservation({
        productName: productName.trim(),
        category,
        material: material.trim(),
        dimensions: dimensions.trim(),
        observedPrice: Math.round(price * 100) / 100,
        priceType,
        location: location.trim(),
        observationDate: new Date().toISOString().slice(0, 10),
        source: source.trim(),
      });
      setProductName('');
      setObservedPrice('');
      setStatusMsg(kn ? 'ಕೈಯಾರೆ ಮಾರುಕಟ್ಟೆ ಅವಲೋಕನ ದಾಖಲಾಗಿದೆ.' : 'Saved as Manual Entry pending admin verification.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to submit observation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="border-b border-[#DFD5C5] pb-6 space-y-1.5">
        <p className="text-xs font-semibold text-[#B57612]">
          {kn ? 'ಪಾರದರ್ಶಕ ಬೆಲೆ ಅವಲೋಕನ' : 'Transparent Price Provenance'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#1B1612]">
          {kn ? 'ಮಾರುಕಟ್ಟೆ ಬುದ್ಧಿಮತ್ತೆ ಮತ್ತು ಬೆಲೆ ಅವಲೋಕನಗಳು' : 'Market Intelligence'}
        </h1>
        <p className="text-sm text-[#5A4E42] max-w-3xl leading-relaxed">
          {kn
            ? 'ಸಗಟು ಮತ್ತು ಚಿಲ್ಲರೆ ದರಗಳನ್ನು ಸ್ಪಷ್ಟ ಮೂಲದ ಗುರುತಿನೊಂದಿಗೆ ಹೋಲಿಸಿ. ಆರಂಭಿಕ ಮಾದರಿ ದರಗಳನ್ನು ಡೆಮೊ ಡೇಟಾ ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ.'
            : 'Compares genuinely similar products with transparent provenance labels. Initial benchmarks are labeled Demo Data or Estimated Values.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              selectedCategory === cat
                ? 'bg-[#134739] text-white'
                : 'bg-[#FFFDF9] border border-[#DFD5C5] text-[#5A4E42] hover:text-[#1B1612]'
            }`}
          >
            {localizeCategory(lang, cat)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-xl text-[#1B1612] mb-4">
              {kn ? 'ಸಗಟು vs ಚಿಲ್ಲರೆ ಗಮನಿಸಿದ ಬೆಲೆಗಳು (₹)' : 'Wholesale vs Retail Observed Prices (₹)'}
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A4E42' }} />
                  <YAxis tickFormatter={(v) => `₹${v}`} tick={{ fontSize: 11, fill: '#5A4E42' }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey={kn ? 'ಸಗಟು' : 'Wholesale'} fill="#B57612" radius={[4, 4, 0, 0]} />
                  <Bar dataKey={kn ? 'ಚಿಲ್ಲರೆ' : 'Retail'} fill="#134739" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#DFD5C5] bg-[#EEE7D9]/55 text-xs text-[#5A4E42]">
                <tr>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಉತ್ಪನ್ನ' : 'Product'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಪ್ರಕಾರ' : 'Type'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಗಮನಿಸಿದ ಬೆಲೆ' : 'Observed Price'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಸ್ಥಳ ಮತ್ತು ದಿನಾಂಕ' : 'Location & Date'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಮೂಲ' : 'Provenance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEE7D9]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[#EEE7D9]/35">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#1B1612]">{o.productName}</p>
                      <p className="text-xs text-[#5A4E42]">{o.material}</p>
                    </td>
                    <td className="py-3 px-4 capitalize text-xs text-[#5A4E42]">{o.priceType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatINR(o.observedPrice)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5A4E42]">
                      {o.location} · {o.observationDate}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#1B1612]">
                      {STATUS_LABELS[o.provenance === 'verified' ? 'verified_obs' : o.provenance]?.[lang] ?? o.provenance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="lg:col-span-4 bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl text-[#1B1612]">
            {kn ? 'ಹೊಸ ಅವಲೋಕನ ಸೇರಿಸಿ' : 'Log Market Observation'}
          </h2>
          <p className="text-xs text-[#5A4E42] leading-relaxed">
            {kn
              ? 'ನೀವು ಸೇರಿಸಿದ ಬೆಲೆ ದಾಖಲೆಗಳು ಆಡಳಿತಾಧಿಕಾರಿ ಪರಿಶೀಲನೆಯವರೆಗೆ ಕೈಯಾರೆ ದಾಖಲು ಎಂದು ಕಾಣಿಸುತ್ತವೆ.'
              : 'Community entries are labeled Manual Entry until verified by an administrator.'}
          </p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder={kn ? 'ಉತ್ಪನ್ನದ ಹೆಸರು' : 'Similar product name'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            >
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>
                  {localizeCategory(lang, c)}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder={kn ? 'ಮರ / ಬಣ್ಣದ ವಿವರ' : 'Wood / lacquer material'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <input
              type="text"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder={kn ? 'ಅಳತೆ (ಉದಾ: 16 cm)' : 'Dimensions (e.g., 16 cm)'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={0.5}
                step="0.01"
                value={observedPrice}
                onChange={(e) => setObservedPrice(e.target.value)}
                placeholder={kn ? 'ಬೆಲೆ (₹)' : 'Price (₹)'}
                className="px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#DFD5C5] rounded-xl"
              />
              <select
                value={priceType}
                onChange={(e) => setPriceType(e.target.value as 'wholesale' | 'retail')}
                className="px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
              >
                <option value="retail">{kn ? 'ಚಿಲ್ಲರೆ' : 'Retail'}</option>
                <option value="wholesale">{kn ? 'ಸಗಟು' : 'Wholesale'}</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={kn ? 'ಸ್ಥಳ' : 'Location'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <input
              type="text"
              required
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder={kn ? 'ಮೂಲದ ವಿವರ' : 'Source description'}
              className="w-full px-3 py-2 text-sm bg-white border border-[#DFD5C5] rounded-xl"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-xs font-semibold bg-[#134739] text-white rounded-xl hover:bg-[#0D352A] disabled:opacity-60 cursor-pointer"
            >
              {user ? (submitting ? t('loading') : kn ? 'ಅವಲೋಕನ ಸಲ್ಲಿಸಿ' : 'Submit Observation') : t('navSignIn')}
            </button>
            {statusMsg && <p className="text-xs text-[#134739] font-medium">{statusMsg}</p>}
          </form>
        </aside>
      </div>
    </div>
  );
}
