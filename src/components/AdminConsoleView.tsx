import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileCheck2,
  Inbox,
  LayoutDashboard,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  ArtisanProfile,
  AuditLog,
  CertificationRecord,
  ContactInquiry,
  CraftPassport,
  Language,
  MarketObservation,
  Order,
  OrderStatus,
  Product,
  UserProfile,
  VerificationStatus,
} from '../types/domain';
import { formatINR } from '../lib/format';
import { IMAGES } from '../data/seedCatalog';
import { CATEGORIES, localizeCategory, localizeText, STATUS_LABELS } from '../lib/i18n';
import { AdminQrScanner } from './AdminQrScanner';

interface AdminConsoleViewProps {
  lang: Language;
  user: UserProfile | null;
  artisans: ArtisanProfile[];
  products: Product[];
  liveProductIds?: Set<string>;
  passports: CraftPassport[];
  certifications: CertificationRecord[];
  observations: MarketObservation[];
  liveObservationIds?: Set<string>;
  orders: Order[];
  inquiries: ContactInquiry[];
  auditLogs: AuditLog[];
  onReviewCertification: (certId: string, artisanId: string, status: VerificationStatus) => Promise<void>;
  onVerifyObservation: (obsId: string) => Promise<void>;
  onOpenPassport: (passportId: string) => void;
  onAdminCreateProduct: (data: {
    name: string;
    category: string;
    material: string;
    dimensions: string;
    description: string;
    imageUrl: string;
    sellingPrice: number;
    stock: number;
    isPublished: boolean;
  }) => Promise<void>;
  onAdjustStock: (product: Product, delta: number, reason: string) => Promise<void>;
  onTogglePublish: (product: Product) => Promise<void>;
  onUpdatePrice: (product: Product, newPrice: number) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onToggleInquiryStatus: (inquiryId: string, nextStatus: 'new' | 'resolved') => Promise<void>;
  onSeedFirestore: () => Promise<string>;
}

type AdminTab = 'overview' | 'scanner' | 'queue' | 'catalog' | 'observations' | 'inbox' | 'audit';

export function AdminConsoleView({
  lang,
  user,
  artisans,
  products,
  liveProductIds,
  passports,
  certifications,
  observations,
  liveObservationIds,
  orders,
  inquiries,
  auditLogs,
  onReviewCertification,
  onVerifyObservation,
  onOpenPassport,
  onAdminCreateProduct,
  onAdjustStock,
  onTogglePublish,
  onUpdatePrice,
  onDeleteProduct,
  onUpdateOrderStatus,
  onToggleInquiryStatus,
  onSeedFirestore,
}: AdminConsoleViewProps) {
  const kn = lang === 'kn';
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchText, setSearchText] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Quick Admin Add Toy state
  const [showAddToy, setShowAddToy] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('Spinning Tops');
  const [newPrice, setNewPrice] = useState('560.00');
  const [newStock, setNewStock] = useState('15');
  const [newMat, setNewMat] = useState('Aale Mara & natural lac');
  const [newDim, setNewDim] = useState('12 cm');
  const [newDesc, setNewDesc] = useState('');
  const [addingToy, setAddingToy] = useState(false);

  const pendingCerts = useMemo(
    () => certifications.filter((c) => c.status === 'submitted' || c.status === 'under_review'),
    [certifications],
  );
  const manualObs = useMemo(
    () => observations.filter((o) => o.provenance === 'manual' || o.provenance === 'demo'),
    [observations],
  );
  const newInquiries = useMemo(
    () => inquiries.filter((i) => i.status === 'new'),
    [inquiries],
  );

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.passportId.toLowerCase().includes(q) ||
        (p.nameKn ?? '').toLowerCase().includes(q),
    );
  }, [products, searchText]);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const msg = await onSeedFirestore();
      setSeedMsg(msg);
    } catch (err) {
      setSeedMsg(err instanceof Error ? err.message : 'Unable to seed Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateToy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingToy(true);
    try {
      await onAdminCreateProduct({
        name: newName.trim(),
        category: newCat,
        material: newMat.trim() || 'Aale Mara & natural lac',
        dimensions: newDim.trim() || '12 cm',
        description: newDesc.trim() || 'Admin-verified Channapatna cooperative craft listing.',
        imageUrl: IMAGES.spinningTops,
        sellingPrice: Math.max(1, Number(newPrice) || 450),
        stock: Math.max(0, Math.round(Number(newStock) || 10)),
        isPublished: true,
      });
      setNewName('');
      setNewDesc('');
      setShowAddToy(false);
    } finally {
      setAddingToy(false);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: kn ? 'ಸಾರಾಂಶ' : 'Overview', icon: LayoutDashboard },
    { id: 'scanner', label: kn ? 'QR ಸ್ಕ್ಯಾನರ್' : 'QR Scanner', icon: QrCode },
    { id: 'queue', label: kn ? 'ದೃಢೀಕರಣ' : 'Verification', icon: FileCheck2, count: pendingCerts.length },
    { id: 'catalog', label: kn ? 'ಗೊಂಬೆ & ದಾಸ್ತಾನು' : 'Toys & Stock', icon: Package, count: products.length },
    { id: 'observations', label: kn ? 'ಮಾರುಕಟ್ಟೆ ದರ' : 'Market Data', icon: TrendingUp, count: manualObs.length },
    { id: 'inbox', label: kn ? 'ಆರ್ಡರ್ & ಸಂದೇಶ' : 'Orders & Inbox', icon: Inbox, count: orders.length + newInquiries.length },
    { id: 'audit', label: kn ? 'ಆಡಿಟ್ ಲಾಗ್' : 'Audit Log', icon: ClipboardCheck, count: auditLogs.length },
  ];

  return (
    <div className="pb-16">
      {/* Distinct Dark Command Header for Admin Portal */}
      <section className="relative overflow-hidden bg-[#1C2329] text-white border-b border-slate-700">
        <svg
          viewBox="0 0 240 240"
          className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 opacity-15 lathe-ring-spin"
          aria-hidden="true"
        >
          <circle cx="120" cy="120" r="108" fill="none" stroke="#E6B85C" strokeWidth="1.5" strokeDasharray="8 8" />
          <circle cx="120" cy="120" r="82" fill="none" stroke="#B33B22" strokeWidth="1.5" />
          <circle cx="120" cy="120" r="56" fill="none" stroke="#34D399" strokeWidth="1.2" strokeDasharray="5 5" />
        </svg>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 relative space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E6B85C] inline-flex items-center gap-1.5 mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                {kn ? 'ವೇದಿಕೆ ನಿಯಂತ್ರಣ ಕೇಂದ್ರ' : 'Admin Command Center'}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-white">
                {kn ? 'ಆಡಳಿತಾಧಿಕಾರಿ ಪೋರ್ಟಲ್' : 'Administrator Console'}
              </h1>
              <p className="text-sm text-slate-300 mt-1.5 max-w-2xl">
                {kn
                  ? 'QR ಪ್ರಮಾಣಪತ್ರ ಸ್ಕ್ಯಾನರ್, ಉತ್ಪನ್ನ/ದಾಸ್ತಾನು ನಿಯಂತ್ರಣ, ಮಾರುಕಟ್ಟೆ ದರ ಪರಿಶೀಲನೆ, ಆರ್ಡರ್‌ಗಳು ಮತ್ತು ವಿಚಾರಣಾ ಪೆಟ್ಟಿಗೆ.'
                  : 'Full platform control: scan QR certificates, manage toys & stock, verify fair-price benchmarks, and review orders & messages.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E6B85C] hover:bg-[#D5A548] text-[#1C2329] text-xs font-bold shadow-sm transition-all cursor-pointer self-start lg:self-auto"
            >
              <QrCode className="w-4 h-4" />
              {kn ? 'QR ಸ್ಕ್ಯಾನರ್ ತೆರೆಯಿರಿ' : 'Launch QR Scanner'}
            </button>
          </div>

          {/* Admin Portal Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {tabs.map(({ id, label, icon: Icon, count }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#FFFDF8] text-[#1C2329] shadow-sm'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                  {typeof count === 'number' && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                        active ? 'bg-[#1C2329]/10 text-[#1C2329]' : 'bg-white/15 text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-up">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 card-lift">
                <p className="text-xs text-[#5D5044]">{kn ? 'ಕುಶಲಕರ್ಮಿಗಳು' : 'Artisan Workshops'}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#1E1711] mt-1">{artisans.length}</p>
              </div>
              <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 card-lift">
                <p className="text-xs text-[#5D5044]">{kn ? 'ಗೊಂಬೆ ಪಟ್ಟಿಗಳು' : 'Toys Listed'}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#1E1711] mt-1">{products.length}</p>
              </div>
              <div className="bg-[#FFFDF8] border border-[#C27E14]/45 rounded-2xl p-5 card-lift">
                <p className="text-xs font-medium text-[#87560A]">{kn ? 'ದೃಢೀಕರಣ ಬಾಕಿ' : 'Pending Certs'}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#87560A] mt-1">{pendingCerts.length}</p>
              </div>
              <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 card-lift">
                <p className="text-xs text-[#5D5044]">{kn ? 'ಹೊಸ ಸಂದೇಶಗಳು' : 'Open Inquiries'}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#B33B22] mt-1">{newInquiries.length}</p>
              </div>
            </div>

            {/* Firestore Starter Seed Banner */}
            <div className="bg-gradient-to-r from-[#FAF2E0] to-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#134739]/10 text-[#134739] flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg text-[#1E1711]">
                    {kn ? 'ಡೇಟಾಬೇಸ್ ಆರಂಭಿಕ ಡೇಟಾ (Firestore Seed)' : 'Populate Real Firestore Database'}
                  </h2>
                  <p className="text-xs text-[#5D5044] mt-0.5 max-w-xl">
                    {user?.authMode === 'google'
                      ? kn
                        ? 'ಒಂದು ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಪ್ರಾರಂಭಿಕ ಕುಶಲಕರ್ಮಿ, ಗೊಂಬೆಗಳು, ಪಾಸ್‌ಪೋರ್ಟ್ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ದರಗಳನ್ನು Firestore ಗೆ ಸೇರಿಸಿ.'
                        : 'Push starter Channapatna artisans, toys, Craft Passports, and price benchmarks directly into Firestore once so your cloud database is populated.'
                      : kn
                        ? 'Google ಮೂಲಕ Admin ಆಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿದಾಗ ನೈಜ Firestore ಗೆ ಡೇಟಾ ಸೇರಿಸಬಹುದು.'
                        : 'Available when signed in with a Google Admin account to populate Firestore once (Local Demo Admin saves to local server JSON).'}
                  </p>
                  {seedMsg && (
                    <p className="text-xs font-semibold text-[#134739] mt-1.5">{seedMsg}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={seeding || user?.authMode !== 'google'}
                onClick={() => void handleSeed()}
                className="px-4 py-2.5 rounded-xl bg-[#134739] hover:bg-[#0D352A] text-white text-xs font-semibold disabled:opacity-45 whitespace-nowrap cursor-pointer shrink-0"
              >
                {seeding ? (kn ? 'ಸೇರಿಸಲಾಗುತ್ತಿದೆ...' : 'Seeding...') : kn ? 'Firestore ಗೆ ಸೇರಿಸಿ' : 'Seed Starter Data'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl text-[#1E1711]">
                    {kn ? 'ಇತ್ತೀಚಿನ ದಾಖಲೆಗಳು' : 'Pending Certifications'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('queue')}
                    className="text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
                  >
                    {kn ? 'ಎಲ್ಲಾ ನೋಡಿ' : 'Open Queue'} →
                  </button>
                </div>
                {pendingCerts.length === 0 ? (
                  <p className="text-sm text-[#5D5044]">
                    {kn ? 'ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ ಇರುವ ದಾಖಲೆಗಳಿಲ್ಲ.' : 'All submitted certification documents are reviewed.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#F0E6D2]">
                    {pendingCerts.slice(0, 3).map((cert) => (
                      <div key={cert.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#1E1711]">{cert.title}</p>
                          <p className="text-xs text-[#5D5044]">
                            {cert.docType} · {STATUS_LABELS[cert.status]?.[lang] ?? cert.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReviewCertification(cert.id, cert.artisanId, 'verified')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#134739] text-white cursor-pointer"
                        >
                          {kn ? 'ದೃಢೀಕರಿಸಿ' : 'Verify'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl text-[#1E1711]">
                    {kn ? 'ತ್ವರಿತ ಕ್ರಮಗಳು' : 'Quick Admin Controls'}
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('scanner')}
                    className="p-4 rounded-xl bg-[#1C2329] text-white text-left space-y-1 hover:bg-[#27313A] transition-colors cursor-pointer"
                  >
                    <QrCode className="w-5 h-5 text-[#E6B85C]" />
                    <p className="text-sm font-semibold">{kn ? 'QR ಸ್ಕ್ಯಾನರ್' : 'Scan Certificate QR'}</p>
                    <p className="text-[11px] text-slate-300">{kn ? 'ಕ್ಯಾಮೆರಾ / ಕೋಡ್ ಪರಿಶೀಲನೆ' : 'Camera or manual lookup'}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('catalog');
                      setShowAddToy(true);
                    }}
                    className="p-4 rounded-xl bg-[#FAF4E8] border border-[#E2D4BA] text-[#1E1711] text-left space-y-1 hover:bg-[#F0E6D2] transition-colors cursor-pointer"
                  >
                    <Plus className="w-5 h-5 text-[#B33B22]" />
                    <p className="text-sm font-semibold">{kn ? 'ಹೊಸ ಗೊಂಬೆ ಸೇರಿಸಿ' : 'Add Cooperative Toy'}</p>
                    <p className="text-[11px] text-[#5D5044]">{kn ? 'ಬೆಲೆ ಮತ್ತು ದಾಸ್ತಾನು ನಿಯಂತ್ರಣ' : 'Direct catalog & stock control'}</p>
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* Admin-Only QR Certificate Scanner Tab */}
        {activeTab === 'scanner' && (
          <AdminQrScanner
            lang={lang}
            passports={passports}
            certifications={certifications}
            artisans={artisans}
            onReviewCertification={onReviewCertification}
            onOpenPassport={onOpenPassport}
          />
        )}

        {/* Verification Queue Tab */}
        {activeTab === 'queue' && (
          <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl divide-y divide-[#F0E6D2] animate-fade-up">
            {certifications.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#134739] mx-auto" />
                <p className="text-sm text-[#5D5044]">
                  {kn ? 'ಸಲ್ಲಿಸಿದ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ.' : 'No submitted certification documents in queue.'}
                </p>
              </div>
            ) : (
              certifications.map((cert) => (
                <div key={cert.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#1E1711]">{cert.title}</p>
                    <p className="text-xs text-[#5D5044]">
                      {cert.docType} · {STATUS_LABELS[cert.status]?.[lang] ?? cert.status}
                      {cert.referenceCode ? ` · Ref ${cert.referenceCode}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onReviewCertification(cert.id, cert.artisanId, 'under_review')}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#E2D4BA] rounded-lg hover:bg-[#F0E6D2] cursor-pointer"
                    >
                      {kn ? 'ಪರಿಶೀಲನೆಯಲ್ಲಿ' : 'Under Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onReviewCertification(cert.id, cert.artisanId, 'verified')}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] cursor-pointer"
                    >
                      {kn ? 'ವೇದಿಕೆ ದೃಢೀಕರಣ' : 'Platform Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onReviewCertification(cert.id, cert.artisanId, 'rejected')}
                      className="px-3 py-1.5 text-xs font-semibold text-[#B33B22] border border-[#B33B22]/30 rounded-lg hover:bg-[#B33B22]/8 cursor-pointer"
                    >
                      {kn ? 'ತಿರಸ್ಕರಿಸಿ' : 'Reject'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* Full Toys & Stock Control Tab */}
        {activeTab === 'catalog' && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#5D5044] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={kn ? 'ಗೊಂಬೆ ಅಥವಾ ಪಾಸ್‌ಪೋರ್ಟ್ ಹುಡುಕಿ...' : 'Search toys or Passport ID...'}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FFFDF8] border border-[#E2D4BA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#134739]/25"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAddToy((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#B33B22] hover:bg-[#96301A] text-white text-xs font-semibold cursor-pointer self-start"
              >
                <Plus className="w-4 h-4" />
                {showAddToy ? (kn ? 'ಫಾರ್ಮ್ ಮುಚ್ಚಿ' : 'Close Form') : kn ? 'ಹೊಸ ಗೊಂಬೆ ಸೇರಿಸಿ' : 'Add Toy Listing'}
              </button>
            </div>

            {showAddToy && (
              <form
                onSubmit={handleCreateToy}
                className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4 animate-fade-up"
              >
                <h3 className="font-display text-lg text-[#1E1711]">
                  {kn ? 'ಹೊಸ ಗೊಂಬೆ ಪಟ್ಟಿ ಸೇರಿಸಿ' : 'Add New Cooperative Toy Listing'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={kn ? 'ಗೊಂಬೆಯ ಹೆಸರು' : 'Toy name'}
                    className="px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-xl lg:col-span-2"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-xl"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>{localizeCategory(lang, cat)}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="Price ₹"
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-xl"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    placeholder="Stock"
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-xl"
                  />
                  <input
                    value={newMat}
                    onChange={(e) => setNewMat(e.target.value)}
                    placeholder={kn ? 'ವಸ್ತು' : 'Material'}
                    className="px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-xl"
                  />
                  <input
                    value={newDim}
                    onChange={(e) => setNewDim(e.target.value)}
                    placeholder={kn ? 'ಅಳತೆ' : 'Dimensions'}
                    className="px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-xl"
                  />
                  <input
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder={kn ? 'ಸಣ್ಣ ವಿವರಣೆ' : 'Short description'}
                    className="px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingToy}
                  className="px-5 py-2 rounded-xl bg-[#134739] hover:bg-[#0D352A] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {addingToy ? (kn ? 'ಸೇರಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving...') : kn ? 'ಪಟ್ಟಿ ಪ್ರಕಟಿಸಿ' : 'Publish Toy'}
                </button>
              </form>
            )}

            <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl overflow-x-auto">
              <table className="w-full min-w-[660px] text-sm text-left">
                <thead className="border-b border-[#E2D4BA] bg-[#F0E6D2]/60 text-xs text-[#5D5044]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">{kn ? 'ಉತ್ಪನ್ನ' : 'Product'}</th>
                    <th className="py-3 px-4 font-semibold">{kn ? 'ವರ್ಗ' : 'Category'}</th>
                    <th className="py-3 px-4 font-semibold text-right">{kn ? 'ನ್ಯಾಯಯುತ ಬೆಲೆ' : 'Fair Price'}</th>
                    <th className="py-3 px-4 font-semibold text-center">{kn ? 'ದಾಸ್ತಾನು' : 'Stock Control'}</th>
                    <th className="py-3 px-4 font-semibold text-right">{kn ? 'ನಿಯಂತ್ರಣ' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E6D2]">
                  {filteredProducts.map((p) => {
                    const isEditable = liveProductIds
                      ? liveProductIds.has(p.id)
                      : !p.isDemoData || user?.authMode === 'demo';
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF4E8]/70">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#1E1711]">{localizeText(lang, p.name, p.nameKn)}</p>
                          <p className="text-[11px] font-mono text-[#5D5044]">{p.passportId}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5D5044]">{localizeCategory(lang, p.category)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          {editingPriceId === p.id ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                step="0.01"
                                value={priceDraft}
                                onChange={(e) => setPriceDraft(e.target.value)}
                                className="w-20 px-2 py-1 text-xs border border-[#134739] rounded-lg bg-white text-right"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = Number(priceDraft);
                                  if (Number.isFinite(next) && next > 0) {
                                    void onUpdatePrice(p, next);
                                  }
                                  setEditingPriceId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-[#134739] text-white text-[11px] cursor-pointer"
                              >
                                OK
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!isEditable) return;
                                setEditingPriceId(p.id);
                                setPriceDraft(p.sellingPrice.toFixed(2));
                              }}
                              title={isEditable ? 'Click to edit price' : 'Starter catalog preview'}
                              className={isEditable ? 'hover:text-[#134739] hover:underline cursor-pointer' : ''}
                            >
                              {formatINR(p.sellingPrice)}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1.5 justify-center w-full">
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() => void onAdjustStock(p, -1, 'admin_adjustment')}
                                className="w-6 h-6 rounded-lg border border-[#E2D4BA] bg-white hover:bg-[#F0E6D2] flex items-center justify-center cursor-pointer"
                                aria-label="Decrease stock"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                            )}
                            <span className="font-mono tabular-nums text-xs font-bold min-w-[2.2rem] text-center">
                              {p.stock}
                            </span>
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() => void onAdjustStock(p, 1, 'admin_adjustment')}
                                className="w-6 h-6 rounded-lg border border-[#E2D4BA] bg-white hover:bg-[#F0E6D2] flex items-center justify-center cursor-pointer"
                                aria-label="Increase stock"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditable ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void onTogglePublish(p)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  p.isPublished
                                    ? 'bg-[#134739]/10 text-[#134739]'
                                    : 'bg-[#F0E6D2] text-[#5D5044]'
                                }`}
                              >
                                {p.isPublished ? (kn ? 'ಪ್ರಕಟಿತ' : 'Live') : kn ? 'ಮರೆಮಾಡಲಾಗಿದೆ' : 'Hidden'}
                              </button>
                              {confirmDeleteId === p.id ? (
                                <div className="inline-flex items-center gap-1 bg-[#B33B22]/10 px-2 py-0.5 rounded-lg">
                                  <span className="text-[10px] font-semibold text-[#B33B22]">
                                    {kn ? 'ಅಳಿಸಬೇಕೆ?' : 'Delete?'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteId(null);
                                      void onDeleteProduct(p);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-[#B33B22] text-white text-[10px] font-semibold cursor-pointer"
                                  >
                                    {kn ? 'ಹೌದು' : 'Yes'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-1.5 py-0.5 rounded bg-white border border-[#E2D4BA] text-[#5D5044] text-[10px] font-semibold cursor-pointer"
                                  >
                                    {kn ? 'ಬೇಡ' : 'No'}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(p.id)}
                                  aria-label="Delete listing"
                                  className="p-1.5 rounded-lg text-[#B33B22] hover:bg-[#B33B22]/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#5D5044]">
                              {kn ? 'ಮಾದರಿ ಪಟ್ಟಿ' : 'Starter Ref'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Market Observations Tab */}
        {activeTab === 'observations' && (
          <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl overflow-x-auto animate-fade-up">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E2D4BA] bg-[#F0E6D2]/60 text-xs text-[#5D5044]">
                <tr>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಉತ್ಪನ್ನ' : 'Product'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ವರ್ಗ' : 'Category'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಪ್ರಕಾರ' : 'Type'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{kn ? 'ದರ' : 'Price'}</th>
                  <th className="py-3 px-4 font-semibold">{kn ? 'ಮೂಲ' : 'Provenance'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{kn ? 'ಕ್ರಮ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6D2]">
                {observations.map((obs) => (
                  <tr key={obs.id} className="hover:bg-[#FAF4E8]/60">
                    <td className="py-3 px-4 font-medium text-[#1E1711]">{obs.productName}</td>
                    <td className="py-3 px-4 text-xs text-[#5D5044]">{localizeCategory(lang, obs.category)}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#5D5044]">{obs.priceType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatINR(obs.observedPrice)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5D5044]">
                      {STATUS_LABELS[obs.provenance]?.[lang] ?? obs.provenance}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {obs.provenance === 'verified' ? (
                        <span className="text-xs text-[#134739] font-semibold">
                          {STATUS_LABELS.verified?.[lang] ?? 'Verified'}
                        </span>
                      ) : liveObservationIds && !liveObservationIds.has(obs.id) ? (
                        <span className="text-[11px] text-[#5D5044]">
                          {kn ? 'ಮಾದರಿ ದರ' : 'Starter Ref'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onVerifyObservation(obs.id)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#134739] text-white cursor-pointer"
                        >
                          {kn ? 'ದೃಢೀಕರಿಸಿ' : 'Verify'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Orders & Contact Inquiries Tab */}
        {activeTab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-up">
            <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl text-[#1E1711]">
                {kn ? 'ಆರ್ಡರ್ ನಿಯಂತ್ರಣ' : 'All Orders'} ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#5D5044]">{kn ? 'ಇನ್ನೂ ಆರ್ಡರ್‌ಗಳಿಲ್ಲ.' : 'No orders placed yet.'}</p>
              ) : (
                <div className="divide-y divide-[#F0E6D2]">
                  {orders.map((ord) => (
                    <div key={ord.id} className="py-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#1E1711]">{ord.buyerName}</p>
                          <p className="text-[11px] font-mono text-[#5D5044]">
                            {ord.id} · {ord.shippingCity} · {formatINR(ord.totalAmount)}
                          </p>
                        </div>
                        <select
                          value={ord.status}
                          onChange={(e) => void onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                          className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#E2D4BA] bg-white"
                        >
                          <option value="placed">Placed</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="crafting">Crafting</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl text-[#1E1711]">
                {kn ? 'ಸಂಪರ್ಕ ಸಂದೇಶಗಳು' : 'Contact Inbox'} ({inquiries.length})
              </h2>
              {inquiries.length === 0 ? (
                <p className="text-sm text-[#5D5044]">
                  {kn ? 'ಸದ್ಯಕ್ಕೆ ಯಾವುದೇ ಸಂದೇಶಗಳಿಲ್ಲ.' : 'No contact messages yet. Submissions from the Contact page appear here.'}
                </p>
              ) : (
                <div className="divide-y divide-[#F0E6D2]">
                  {inquiries.map((inq) => (
                    <div key={inq.id} className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#1E1711]">{inq.name}</p>
                          <p className="text-[11px] text-[#5D5044]">{inq.email} · {inq.topic.replace('_', ' ')}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleInquiryStatus(inq.id, inq.status === 'new' ? 'resolved' : 'new')}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer ${
                            inq.status === 'resolved'
                              ? 'bg-[#134739]/10 text-[#134739]'
                              : 'bg-[#B33B22]/10 text-[#B33B22]'
                          }`}
                        >
                          {inq.status === 'resolved' ? (kn ? 'ಪರಿಹರಿಸಲಾಗಿದೆ' : 'Resolved') : kn ? 'ಹೊಸದು' : 'New'}
                        </button>
                      </div>
                      <p className="text-xs text-[#5D5044] leading-relaxed">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Audit Log Tab */}
        {activeTab === 'audit' && (
          <section className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl divide-y divide-[#F0E6D2] text-xs animate-fade-up">
            {auditLogs.length === 0 ? (
              <p className="p-6 text-sm text-[#5D5044]">
                {kn ? 'ಇನ್ನೂ ಯಾವುದೇ ಆಡಳಿತ ಕ್ರಮಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No moderation actions recorded yet.'}
              </p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#1E1711]">{log.action}</span>
                  <span className="text-[#5D5044]">{log.summary}</span>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  );
}
