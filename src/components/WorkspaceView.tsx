import { useEffect, useState } from 'react';
import {
  Plus,
  QrCode,
  Trash2,
  AlertCircle,
  Calculator,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Upload,
  Image as ImageIcon,
  PlayCircle,
  UserCheck,
} from 'lucide-react';
import type {
  ArtisanProfile,
  Language,
  Order,
  OrderStatus,
  Product,
  UserProfile,
  WorkshopRecord,
} from '../types/domain';
import { CATEGORIES, localizeCategory, localizeText, STATUS_LABELS, useT } from '../lib/i18n';
import { formatINR } from '../lib/format';
import { IMAGES } from '../data/seedCatalog';
import { calculateFairPricing } from '../lib/pricing';
import { SafeImage } from './SafeImage';
import { CartStepperButton } from './CartStepperButton';
import type { WorkspaceSubTab } from './ArtisanStudioBar';
import {
  EmptyOrdersGraphic,
  EmptySavedGraphic,
  EmptyToysGraphic,
  WorkshopOverviewGraphic,
} from './ArtisanGraphics';

interface WorkspaceViewProps {
  lang: Language;
  user: UserProfile | null;
  myArtisan: ArtisanProfile | null;
  myProducts: Product[];
  allProducts: Product[];
  wishlistIds: Set<string>;
  workshopRecords: WorkshopRecord[];
  orders: Order[];
  onOpenAuth: () => void;
  onSaveArtisan: (data: {
    name: string;
    workshopName: string;
    location: string;
    specialisation: string;
    yearsExperience: number;
    bio: string;
    skills: string[];
    photoUrl?: string;
  }) => Promise<void>;
  onCreateProduct: (data: {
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
  onTogglePublish: (product: Product) => Promise<void>;
  onAdjustStock: (product: Product, delta: number, reason: string) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onLogWorkshopBatch: (data: {
    batchName: string;
    quantity: number;
    woodCost: number;
    lacquerCost: number;
    labourHours: number;
    labourRate: number;
    finishingCost: number;
    packagingCost: number;
    transportCost: number;
    overheadCost: number;
    wastagePct: number;
    notes: string;
  }) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onOpenPassport: (passportId: string) => void;
  onAddToBag: (product: Product) => void;
  getCartQty?: (productId: string) => number;
  onUpdateCartQty?: (product: Product, delta: number) => void;
  suggestedFairPrice?: number | null;
  onConsumeSuggestedFairPrice?: () => void;
  onNavigateTab: (view: 'pricing' | 'market' | 'certifications' | 'gombesaathi' | 'admin' | 'marketplace' | 'artisans' | 'knowledge' | 'welcome') => void;
  activeSubTab?: WorkspaceSubTab;
  onChangeSubTab?: (tab: WorkspaceSubTab) => void;
  onOpenTutorial?: () => void;
}

type SubTab = WorkspaceSubTab;

async function compressImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Selected file is not a valid image.'));
    el.src = dataUrl;
  });

  const maxWidth = 960;
  const maxHeight = 720;
  const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing is not supported in this browser.');
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.84);
}

export function WorkspaceView({
  lang,
  user,
  myArtisan,
  myProducts,
  allProducts,
  wishlistIds,
  workshopRecords,
  orders,
  onOpenAuth,
  onSaveArtisan,
  onCreateProduct,
  onTogglePublish,
  onAdjustStock,
  onDeleteProduct,
  onLogWorkshopBatch,
  onUpdateOrderStatus,
  onOpenPassport,
  onAddToBag,
  getCartQty,
  onUpdateCartQty,
  suggestedFairPrice,
  onConsumeSuggestedFairPrice,
  onNavigateTab,
  activeSubTab,
  onChangeSubTab,
  onOpenTutorial,
}: WorkspaceViewProps) {
  const t = useT(lang);
  const [localTab, setLocalTab] = useState<SubTab>(user?.role === 'customer' ? 'orders' : 'dashboard');
  const tab = activeSubTab ?? localTab;
  const setTab = (next: SubTab) => {
    setLocalTab(next);
    onChangeSubTab?.(next);
  };
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Artisan profile form
  const [aName, setAName] = useState(myArtisan?.name || user?.displayName || '');
  const [aWorkshop, setAWorkshop] = useState(myArtisan?.workshopName || '');
  const [aLocation, setALocation] = useState(myArtisan?.location || 'Channapatna, Karnataka');
  const [aSpec, setASpec] = useState(myArtisan?.specialisation || 'Aale Mara lathe turning & natural lacquer');
  const [aYears, setAYears] = useState(String(myArtisan?.yearsExperience ?? 10));
  const [aBio, setABio] = useState(myArtisan?.bio || '');
  const [aSkills, setASkills] = useState((myArtisan?.skills ?? ['Lathe turning', 'Natural lacquer']).join(', '));
  const [aPhotoUrl, setAPhotoUrl] = useState(myArtisan?.photoUrl || IMAGES.masterPortrait);
  const [uploadingProfilePhoto, setUploadingProfilePhoto] = useState(false);
  const [profilePhotoErr, setProfilePhotoErr] = useState<string | null>(null);

  useEffect(() => {
    if (myArtisan) {
      setAName(myArtisan.name);
      setAWorkshop(myArtisan.workshopName);
      setALocation(myArtisan.location);
      setASpec(myArtisan.specialisation);
      setAYears(String(myArtisan.yearsExperience));
      setABio(myArtisan.bio);
      setASkills((myArtisan.skills ?? []).join(', '));
      if (myArtisan.photoUrl) setAPhotoUrl(myArtisan.photoUrl);
    }
  }, [myArtisan]);

  // New product form
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('Nesting Dolls');
  const [pCustomCat, setPCustomCat] = useState('');
  const [pMat, setPMat] = useState('Aale Mara & natural lac');
  const [pDim, setPDim] = useState('16 cm');
  const [pDesc, setPDesc] = useState('');
  const [pImg, setPImg] = useState(IMAGES.nestingDolls);
  const [pImgSource, setPImgSource] = useState<'preset' | 'uploaded' | 'url'>('preset');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [pPrice, setPPrice] = useState('1200.00');
  const [pStock, setPStock] = useState('10');

  useEffect(() => {
    if (typeof suggestedFairPrice === 'number' && Number.isFinite(suggestedFairPrice) && suggestedFairPrice > 0) {
      setPPrice(suggestedFairPrice.toFixed(2));
      onConsumeSuggestedFairPrice?.();
    }
  }, [suggestedFairPrice, onConsumeSuggestedFairPrice]);

  // Workshop batch log form
  const [bName, setBName] = useState('');
  const [bQty, setBQty] = useState('10');
  const [bWood, setBWood] = useState('1800');
  const [bLac, setBLac] = useState('750');
  const [bHrs, setBHrs] = useState('16');
  const [bRate, setBRate] = useState('180');
  const [bFinish, setBFinish] = useState('300');
  const [bPack, setBPack] = useState('350');
  const [bTrans, setBTrans] = useState('250');
  const [bOver, setBOver] = useState('400');
  const [bWaste, setBWaste] = useState('8');

  if (!user) {
    const knGate = lang === 'kn';
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B33B22]">
          {knGate ? 'ಚನ್ನಪಟ್ಟಣ ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್' : 'Channapatna Artisan Portal'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#1E1711]">{t('navWorkspace')}</h1>
        <p className="text-sm text-[#5D5044] max-w-lg mx-auto leading-relaxed">
          {knGate
            ? 'ನಿಮ್ಮ ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆಗಳ ಬೆಲೆ ಲೆಕ್ಕಾಚಾರ ಮಾಡಲು, ಉತ್ಪನ್ನಗಳನ್ನು ಪ್ರಕಟಿಸಲು, QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಪಡೆಯಲು ಮತ್ತು ಆರ್ಡರ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.'
            : 'Sign in to manage your Channapatna workshop profile, fair pricing calculator, toy listings with QR Craft Passports, private cost logs, and buyer orders.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenAuth}
            className="lacquer-sheen px-6 py-2.5 text-sm font-semibold bg-[#B33B22] text-white rounded-full hover:bg-[#96301B] cursor-pointer shadow-sm"
          >
            {t('navSignIn')}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('pricing')}
            className="px-6 py-2.5 text-sm font-semibold bg-[#FFFDF8] border border-[#E2D4BA] text-[#1E1711] rounded-full hover:bg-[#F0E6D2] cursor-pointer"
          >
            {knGate ? 'ಬೆಲೆ ಲೆಕ್ಕ ಪ್ರಯತ್ನಿಸಿ' : 'Try Fair Price Calculator'}
          </button>
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#FAF4E8] border border-[#E2D4BA] text-[#134739] rounded-full hover:bg-[#F0E6D2] cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" />
              {knGate ? 'ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ ನೋಡಿ' : 'Watch 1-Min Tutorial'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const isBuyer = user.role === 'customer';
  const activeTab: SubTab =
    isBuyer && (tab === 'workshop' || tab === 'products') ? 'orders' : tab;

  const totalOrderRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const lowStockProducts = myProducts.filter((p) => p.stock - p.reservedStock <= 3);
  const totalProductionSpend = workshopRecords.reduce((s, r) => s + r.totalCost, 0);
  const wishlistProducts = allProducts.filter((p) => wishlistIds.has(p.id));
  const latestBatch = workshopRecords[0] ?? null;
  const latestBatchPricing = latestBatch
    ? calculateFairPricing({
        woodCost: latestBatch.woodCost,
        lacquerCost: latestBatch.lacquerCost,
        labourHours: latestBatch.labourHours,
        labourRate: latestBatch.labourRate,
        finishingCost: latestBatch.finishingCost ?? 0,
        packagingCost: latestBatch.packagingCost ?? 0,
        transportCost: latestBatch.transportCost ?? 0,
        overheadCost: latestBatch.overheadCost ?? 0,
        wastagePct: latestBatch.wastagePct ?? 0,
        quantity: latestBatch.quantity,
        desiredMarkupPct: 65,
      })
    : null;
  const batchPreview = calculateFairPricing({
    woodCost: Number(bWood) || 0,
    lacquerCost: Number(bLac) || 0,
    labourHours: Number(bHrs) || 0,
    labourRate: Number(bRate) || 0,
    finishingCost: Number(bFinish) || 0,
    packagingCost: Number(bPack) || 0,
    transportCost: Number(bTrans) || 0,
    overheadCost: Number(bOver) || 0,
    wastagePct: Number(bWaste) || 0,
    quantity: Number(bQty) || 1,
    desiredMarkupPct: 65,
  });
  const kn = lang === 'kn';

  const runAction = async (fn: () => Promise<void>, successText: string): Promise<boolean> => {
    setErr(null);
    setMsg(null);
    try {
      await fn();
      setMsg(successText);
      return true;
    } catch (error) {
      setErr(error instanceof Error ? error.message : kn ? 'ಕಾರ್ಯ ವಿಫಲವಾಗಿದೆ.' : 'Operation failed.');
      return false;
    }
  };

  const buyerSidebarTabs: Array<[SubTab, string]> = [
    ['dashboard', kn ? 'ಸಾರಾಂಶ' : 'Account Overview'],
    ['orders', kn ? 'ನನ್ನ ಆರ್ಡರ್‌ಗಳು' : 'My Orders'],
    ['wishlist', kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Saved Favourites'],
  ];

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadErr('Please select a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadErr('Image file is larger than 8 MB. Please choose a smaller photo.');
      return;
    }
    setUploadErr(null);
    setUploadingImg(true);
    try {
      const compressed = await compressImageFile(file);
      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: compressed }),
      });
      const body = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !body.imageUrl) {
        throw new Error(body.error || 'Could not upload image.');
      }
      setPImg(body.imageUrl);
      setPImgSource('uploaded');
    } catch (error) {
      setUploadErr(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleArtisanPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfilePhotoErr('Please select a JPG, PNG, or WebP portrait image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setProfilePhotoErr('Image file is larger than 8 MB. Please choose a smaller photo.');
      return;
    }
    setProfilePhotoErr(null);
    setUploadingProfilePhoto(true);
    try {
      const compressed = await compressImageFile(file);
      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: compressed }),
      });
      const body = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !body.imageUrl) {
        throw new Error(body.error || 'Could not upload profile photo.');
      }
      setAPhotoUrl(body.imageUrl);
    } catch (error) {
      setProfilePhotoErr(error instanceof Error ? error.message : 'Profile photo upload failed.');
    } finally {
      setUploadingProfilePhoto(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Buyer Sidebar (Artisans & Admins use the dedicated ArtisanStudioBar above) */}
      {isBuyer && (
        <aside className="lg:col-span-3 bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-4 space-y-5">
          <div className="px-2 pb-3 border-b border-[#DFD7C8]">
            <p className="text-sm font-semibold text-[#1C1814] truncate">{user.displayName}</p>
            <p className="text-xs text-[#5E5348] capitalize mt-0.5">
              {kn ? 'ಗ್ರಾಹಕ ಖಾತೆ' : 'Buyer account'}
            </p>
          </div>

          <nav className="space-y-1" aria-label="Account sections">
            {buyerSidebarTabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                  activeTab === key ? 'bg-[#144D3D] text-white font-medium' : 'text-[#1C1814] hover:bg-[#EBE4D6]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="pt-3 border-t border-[#DFD7C8] space-y-1">
            <p className="px-3 text-[11px] font-medium text-[#5E5348] mb-1">
              {kn ? 'ಅನ್ವೇಷಿಸಿ' : 'Explore'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('welcome')}
              className="w-full text-left px-3 py-2 text-sm text-[#1C1814] hover:bg-[#EBE4D6] rounded-lg cursor-pointer"
            >
              {kn ? 'ಸ್ವಾಗತ ಪುಟ' : 'Welcome Home'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('marketplace')}
              className="w-full text-left px-3 py-2 text-sm text-[#1C1814] hover:bg-[#EBE4D6] rounded-lg cursor-pointer"
            >
              {t('navMarketplace')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('artisans')}
              className="w-full text-left px-3 py-2 text-sm text-[#1C1814] hover:bg-[#EBE4D6] rounded-lg cursor-pointer"
            >
              {t('navArtisans')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('knowledge')}
              className="w-full text-left px-3 py-2 text-sm text-[#1C1814] hover:bg-[#EBE4D6] rounded-lg cursor-pointer"
            >
              {t('navKnowledge')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('gombesaathi')}
              className="w-full text-left px-3 py-2 text-sm text-[#1C1814] hover:bg-[#EBE4D6] rounded-lg cursor-pointer"
            >
              {t('workspaceAi')}
            </button>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <div className={`${isBuyer ? 'lg:col-span-9' : 'lg:col-span-12'} space-y-6`}>
        {msg && (
          <div className="p-3.5 rounded-lg bg-[#144D3D]/10 border border-[#144D3D]/20 text-[#144D3D] text-xs font-medium">{msg}</div>
        )}
        {err && (
          <div className="p-3.5 rounded-lg bg-[#B34229]/10 border border-[#B34229]/20 text-[#B34229] text-xs font-medium">{err}</div>
        )}

        {activeTab === 'dashboard' && isBuyer && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl text-[#1C1814]">
              {kn ? 'ನನ್ನ ಖಾತೆ' : 'My Account'}
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-5">
                <p className="text-xs text-[#5E5348]">{kn ? 'ಆರ್ಡರ್‌ಗಳು' : 'Orders Placed'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1C1814] mt-1">{orders.length}</p>
              </div>
              <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-5">
                <p className="text-xs text-[#5E5348]">{kn ? 'ಒಟ್ಟು ಖರೀದಿ (ಪ್ರದರ್ಶನ)' : 'Simulated Order Total'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1B1612] mt-1">
                  {formatINR(totalOrderRevenue)}
                </p>
              </div>
              <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl p-5">
                <p className="text-xs text-[#5A4E42]">{kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Saved Favourites'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1B1612] mt-1">{wishlistIds.size}</p>
              </div>
            </div>

            <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl text-[#1C1814]">
                  {kn ? 'ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Ready to discover handcrafted toys?'}
                </h2>
                <p className="text-sm text-[#5E5348]">
                  {kn
                    ? 'ಪ್ರತಿ ಗೊಂಬೆಯೂ ನೈಸರ್ಗಿಕ ಬಣ್ಣ ಮತ್ತು ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನೊಂದಿಗೆ ಬರುತ್ತದೆ.'
                    : 'Every piece links directly to an artisan workshop and scannable Craft Passport.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="px-5 py-2.5 text-sm font-semibold bg-[#144D3D] text-white rounded-lg hover:bg-[#0E3A2E] whitespace-nowrap cursor-pointer"
              >
                {t('heroPrimaryCta')}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'dashboard' && !isBuyer && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display text-3xl text-[#1E1711]">{t('workspaceDashboard')}</h1>
              {onOpenTutorial && (
                <button
                  type="button"
                  onClick={onOpenTutorial}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full bg-[#FAF4E8] border border-[#E2D4BA] text-[#B33B22] hover:bg-[#F0E6D2] transition-colors cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  {kn ? '1-ನಿಮಿಷದ ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ ನೋಡಿ' : 'Watch 1-Min Tutorial Video'}
                </button>
              )}
            </div>

            {!myArtisan && (
              <div className="rounded-2xl bg-[#C27E14]/10 border border-[#C27E14]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-full bg-[#C27E14]/20 text-[#8C5B0B] flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#1E1711]">
                      {kn ? 'ಹಂತ 1: ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ' : 'First step: Save your workshop profile'}
                    </p>
                    <p className="text-xs text-[#5D5044] leading-relaxed">
                      {kn
                        ? 'ಗೊಂಬೆಗಳನ್ನು ಮಾರುಕಟ್ಟೆಗೆ ಸೇರಿಸುವ ಮೊದಲು ನಿಮ್ಮ ಹೆಸರು, ಊರು ಮತ್ತು ಫೋಟೋವನ್ನು ಒಮ್ಮೆ ಉಳಿಸಿ.'
                        : 'Save your workshop name, town, and photo once so you can list toys and generate QR Craft Passports.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('workshop')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#B33B22] text-white rounded-full hover:bg-[#96301B] whitespace-nowrap cursor-pointer shrink-0"
                >
                  {kn ? 'ಪ್ರೊಫೈಲ್ ಸಿದ್ಧಪಡಿಸಿ' : 'Set Up Workshop Profile'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* AI Fair Pricing Spotlight */}
            <div className="rounded-2xl bg-gradient-to-br from-[#134739] to-[#0D352A] text-[#FFFDF8] p-6 sm:p-7 space-y-5 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#F2D194]">
                    <Calculator className="w-3.5 h-3.5" />
                    {kn ? 'ಎಐ ನ್ಯಾಯಯುತ ಬೆಲೆ ಕೇಂದ್ರ' : 'AI Fair Pricing Spotlight'}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl leading-snug">
                    {kn
                      ? 'ಮಾರಾಟಕ್ಕೆ ಮುನ್ನ ಪ್ರತಿ ಗೊಂಬೆಯ ನಿಜವಾದ ವೆಚ್ಚ ಮತ್ತು ನ್ಯಾಯಯುತ ಬೆಲೆಯನ್ನು ತಿಳಿಯಿರಿ'
                      : 'Protect your craft margin before quoting any buyer'}
                  </h2>
                  <p className="text-sm text-[#EAE4D8]/90 leading-relaxed">
                    {kn
                      ? 'ಮರ, ನೈಸರ್ಗಿಕ ಅರಗು, ನಿಮ್ಮ ಶ್ರಮದ ಗಂಟೆಗಳು, ಪ್ಯಾಕೇಜಿಂಗ್ ಮತ್ತು ವ್ಯರ್ಥದ ಪ್ರಮಾಣವನ್ನು ಲೆಕ್ಕ ಹಾಕಿ ನ್ಯಾಯಯುತ ಸಗಟು ಮತ್ತು ಚಿಲ್ಲರೆ ಬೆಲೆಯನ್ನು ಪಡೆಯಿರಿ.'
                      : 'Calculate true cost per unit across timber, natural lacquer, your labour hours, packaging, and turning wastage — then compare wholesale and retail margins.'}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row md:flex-col items-center gap-3 shrink-0">
                  <div className="hidden md:block">
                    <WorkshopOverviewGraphic />
                  </div>
                  <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('pricing')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B87A14] text-white rounded-lg hover:bg-[#9F6A0E] transition-colors cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    {kn ? 'ಬೆಲೆ ಪ್ರಯೋಗಾಲಯ ತೆರೆಯಿರಿ' : 'Open Fair Pricing Lab'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('gombesaathi')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-white/10 text-white border border-white/25 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {kn ? 'ಗೊಂಬೆಸಾಥಿ ಬೆಲೆ ಸಲಹೆ' : 'Ask GombeSaathi Advisor'}
                  </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15">
                <div className="bg-white/10 rounded-xl p-3.5">
                  <p className="text-[11px] text-[#EAE4D8]/80">
                    {latestBatch ? `Latest batch: ${latestBatch.batchName}` : 'No batch logged yet'}
                  </p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                    {formatINR(latestBatchPricing?.unitCost ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#EAE4D8]/75">
                    {latestBatch ? 'True cost per toy' : 'Log a batch under Workshop Logs'}
                  </p>
                </div>
                <div className="bg-white/10 rounded-xl p-3.5">
                  <p className="text-[11px] text-[#EAE4D8]/80">{kn ? 'ಶಿಫಾರಸು ಸಗಟು ಬೆಲೆ' : 'Suggested Wholesale Price'}</p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                    {formatINR(latestBatchPricing?.wholesalePrice ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#EAE4D8]/75">
                    {latestBatchPricing ? `${latestBatchPricing.wholesaleMarkupPct.toFixed(1)}% markup for bulk buyers` : 'Calculated after batch entry'}
                  </p>
                </div>
                <div className="bg-white/10 rounded-xl p-3.5">
                  <p className="text-[11px] text-[#EAE4D8]/80">{kn ? 'ಶಿಫಾರಸು ಚಿಲ್ಲರೆ ಬೆಲೆ' : 'Suggested Fair Retail Price'}</p>
                  <p className="font-mono text-xl font-semibold tabular-nums text-[#F2D194] mt-0.5">
                    {formatINR(latestBatchPricing?.recommendedRetailPrice ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#EAE4D8]/75">
                    {latestBatchPricing ? `${latestBatchPricing.retailGrossMarginPct.toFixed(1)}% gross margin (direct buyer)` : 'Fair target before listing'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl p-5">
                <p className="text-xs text-[#5A4E42]">{kn ? 'ಸಕ್ರಿಯ ಉತ್ಪನ್ನಗಳು' : 'Active Products'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1B1612] mt-1">{myProducts.length}</p>
                <p className="text-[11px] text-[#5A4E42] mt-1">Listed on marketplace</p>
              </div>
              <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl p-5">
                <p className="text-xs text-[#5A4E42]">{kn ? 'ಆರ್ಡರ್ ಮೌಲ್ಯ' : 'Simulated Order Value'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1B1612] mt-1">
                  {formatINR(totalOrderRevenue)}
                </p>
                <p className="text-[11px] text-[#5A4E42] mt-1">Across {orders.length} order(s)</p>
              </div>
              <div className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl p-5">
                <p className="text-xs text-[#5A4E42]">{kn ? 'ಬ್ಯಾಚ್ ವೆಚ್ಚಗಳು' : 'Logged Batch Expenses'}</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1B1612] mt-1">
                  {formatINR(totalProductionSpend)}
                </p>
                <p className="text-[11px] text-[#5A4E42] mt-1">Across {workshopRecords.length} private log(s)</p>
              </div>
              <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-5">
                <p className="text-xs text-[#5E5348]">Low-Stock Alerts</p>
                <p className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${lowStockProducts.length > 0 ? 'text-[#B34229]' : 'text-[#144D3D]'}`}>
                  {lowStockProducts.length}
                </p>
                <p className="text-[11px] text-[#5E5348] mt-1">3 or fewer units left</p>
              </div>
            </div>

            {lowStockProducts.length > 0 && (
              <div className="bg-[#B87A14]/8 border border-[#B87A14]/30 rounded-xl p-5 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8C5B0B]">
                  <AlertCircle className="w-4 h-4" />
                  Low Stock Attention
                </p>
                <ul className="text-xs text-[#5E5348] space-y-1">
                  {lowStockProducts.map((p) => (
                    <li key={p.id}>
                      <span className="font-medium text-[#1C1814]">{p.name}</span> — {Math.max(0, p.stock - p.reservedStock)} units remaining
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-[#FFFDF8] border border-[#E2D4BA] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl text-[#1E1711]">
                  {kn ? 'ಸುಲಭ ಕುಶಲಕರ್ಮಿ ಹಂತಗಳು' : 'Recommended Artisan Workflow'}
                </h2>
                {onOpenTutorial && (
                  <button
                    type="button"
                    onClick={onOpenTutorial}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B33B22] hover:underline cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    {kn ? 'ಹೇಗೆ ಮಾಡಬೇಕೆಂದು ನೋಡಿ' : 'Play guided walkthrough'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => setTab('workshop')}
                  className="text-left p-4 rounded-xl bg-[#FAF4E8] border border-[#E2D4BA] hover:border-[#134739]/50 transition-colors cursor-pointer space-y-1 card-lift"
                >
                  <p className="font-semibold text-[#134739]">
                    {kn ? '1. ಪ್ರೊಫೈಲ್ & ವೆಚ್ಚ ದಾಖಲಿಸಿ' : '1. Profile & Cost Logs'}
                  </p>
                  <p className="text-[#5D5044] leading-relaxed">
                    {kn
                      ? 'ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಫೋಟೋ ಮತ್ತು ಬ್ಯಾಚ್ ವೆಚ್ಚಗಳನ್ನು ಖಾಸಗಿಯಾಗಿ ದಾಖಲಿಸಿ.'
                      : 'Set up your workshop portrait and privately record wood, lacquer & labour costs.'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pricing')}
                  className="text-left p-4 rounded-xl bg-[#C27E14]/10 border border-[#C27E14]/30 hover:border-[#C27E14] transition-colors cursor-pointer space-y-1 card-lift"
                >
                  <p className="font-semibold text-[#8C5B0B] inline-flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {kn ? '2. ನ್ಯಾಯಯುತ ಬೆಲೆ ಪರಿಶೀಲಿಸಿ' : '2. Check Fair Price'}
                  </p>
                  <p className="text-[#5D5044] leading-relaxed">
                    {kn
                      ? 'ಕೇವಲ 4 ಅಂಕಿಗಳಲ್ಲಿ ನಿಮ್ಮ ನಿಜವಾದ ವೆಚ್ಚ ಮತ್ತು ನೇರ ಮಾರಾಟ ಬೆಲೆಯನ್ನು ತಿಳಿಯಿರಿ.'
                      : 'Use Simple Mode with 4 easy numbers to calculate your fair direct selling price.'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className="text-left p-4 rounded-xl bg-[#FAF4E8] border border-[#E2D4BA] hover:border-[#134739]/50 transition-colors cursor-pointer space-y-1 card-lift"
                >
                  <p className="font-semibold text-[#134739]">
                    {kn ? '3. ಗೊಂಬೆ & QR ಪಾಸ್‌ಪೋರ್ಟ್' : '3. Publish w/ QR Passport'}
                  </p>
                  <p className="text-[#5D5044] leading-relaxed">
                    {kn
                      ? 'ನನ್ನ ಗೊಂಬೆಗಳು ವಿಭಾಗದಲ್ಲಿ ಫೋಟೋ ಸೇರಿಸಿ ಪ್ರಕಟಿಸಿ — QR ಪಾಸ್‌ಪೋರ್ಟ್ ತಾನಾಗಿಯೇ ಸಿದ್ಧವಾಗುತ್ತದೆ.'
                      : 'Upload your toy photo under My Toys to auto-generate a public QR Craft Passport.'}
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'workshop' && !isBuyer && (
          <div className="space-y-8">
            <section className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl text-[#1C1814]">
                  {myArtisan ? 'Update Artisan Profile & Storefront' : 'Register Artisan Workshop'}
                </h2>
                <p className="text-xs text-[#5E5348]">
                  This public profile appears on your storefront and links to every Craft Passport you publish.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      onSaveArtisan({
                        name: aName.trim(),
                        workshopName: aWorkshop.trim(),
                        location: aLocation.trim(),
                        specialisation: aSpec.trim(),
                        yearsExperience: Number(aYears) || 0,
                        bio: aBio.trim(),
                        skills: aSkills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10),
                        photoUrl: aPhotoUrl.trim() || IMAGES.masterPortrait,
                      }),
                    'Artisan profile saved.',
                  );
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                {/* Artisan Portrait / Workshop Photo Uploader */}
                <div className="sm:col-span-2 rounded-2xl bg-[#FAF4E8] border border-[#E2D4BA] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-[#FFFDF8] shadow-sm bg-[#F0E6D2] shrink-0">
                    <SafeImage
                      src={aPhotoUrl || IMAGES.masterPortrait}
                      alt={aName || 'Artisan portrait'}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#1E1711]">
                        {kn ? 'ಕುಶಲಕರ್ಮಿ ಅಥವಾ ಕಾರ್ಯಾಗಾರದ ಫೋಟೋ' : 'Artisan Portrait / Workshop Photo'}
                      </span>
                      <span className="text-[11px] text-[#5D5044]">
                        {kn ? 'ನಿಮ್ಮ ಸಾರ್ವಜನಿಕ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ' : 'Shown on your public storefront & toy pages'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#134739] text-white rounded-full hover:bg-[#0D352A] transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingProfilePhoto ? (kn ? 'ಅಪ್‌ಲೋಡ್...' : 'Uploading...') : kn ? 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingProfilePhoto}
                          onChange={(e) => void handleArtisanPhotoChange(e)}
                          className="sr-only"
                        />
                      </label>
                      {[
                        { label: kn ? 'ಮಾಸ್ಟರ್ ಪೋರ್ಟ್ರೇಟ್' : 'Master Portrait', url: IMAGES.masterPortrait },
                        { label: kn ? 'ಕಾರ್ಯಾಗಾರ' : 'Workshop View', url: IMAGES.heroWorkshop },
                        { label: kn ? 'ಬುಗುರಿ ಕಲೆ' : 'Turning Craft', url: IMAGES.spinningTops },
                      ].map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => {
                            setAPhotoUrl(preset.url);
                            setProfilePhotoErr(null);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                            aPhotoUrl === preset.url
                              ? 'bg-[#1E1711] text-[#FAF4E8] border-[#1E1711]'
                              : 'bg-white text-[#5D5044] border-[#E2D4BA] hover:bg-[#F0E6D2]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    {profilePhotoErr && (
                      <p className="text-xs text-[#B33B22] font-medium">{profilePhotoErr}</p>
                    )}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಕುಶಲಕರ್ಮಿಯ ಪೂರ್ಣ ಹೆಸರು *' : 'Artisan Full Name *'}</span>
                  <input required value={aName} onChange={(e) => setAName(e.target.value)} placeholder={kn ? 'ಉದಾ: ರಮೇಶ್ ಗೌಡ' : 'e.g., Ramesh Gowda'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಗ್ರಾಹಕರಿಗೆ ಮುಖ್ಯ ಕುಶಲಕರ್ಮಿಯಾಗಿ ಕಾಣಿಸುತ್ತದೆ.' : 'Shown to buyers as the master craftsperson.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಕಾರ್ಯಾಗಾರ / ಸ್ಟುಡಿಯೋ ಹೆಸರು *' : 'Workshop / Studio Name *'}</span>
                  <input required value={aWorkshop} onChange={(e) => setAWorkshop(e.target.value)} placeholder={kn ? 'ಉದಾ: ಕಾವೇರಿ ಅರಗು ಕಲೆಗಳು' : 'e.g., Kaveri Lacquer Works'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಸಾರ್ವಜನಿಕ ಅಂಗಡಿಯ ಹೆಸರು.' : 'Your public storefront brand name.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಊರು / ಸ್ಥಳ *' : 'Town / Location *'}</span>
                  <input required value={aLocation} onChange={(e) => setALocation(e.target.value)} placeholder={kn ? 'ಉದಾ: ಚನ್ನಪಟ್ಟಣ, ಕರ್ನಾಟಕ' : 'e.g., Channapatna, Karnataka'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ತೋರಿಸುವ ಮೂಲ.' : 'Origin displayed on your QR Craft Passports.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಕಲಾ ಪರಿಣತಿ *' : 'Craft Specialisation *'}</span>
                  <input required value={aSpec} onChange={(e) => setASpec(e.target.value)} placeholder={kn ? 'ಉದಾ: ಆಲೆ ಮರ ಲೇಥ್ ಕೆತ್ತನೆ & ನೈಸರ್ಗಿಕ ಅರಗು' : 'e.g., Aale Mara lathe turning & natural lacquer'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಮುಖ್ಯ ತಂತ್ರ ಅಥವಾ ಗೊಂಬೆಗಳ ಪ್ರಕಾರ.' : 'Main technique or toy line your workshop makes.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಅನುಭವದ ವರ್ಷಗಳು *' : 'Years of Experience *'}</span>
                  <input required type="number" min={0} value={aYears} onChange={(e) => setAYears(e.target.value)} placeholder="10" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಚನ್ನಪಟ್ಟಣ ಗೊಂಬೆ ಕಲೆಯಲ್ಲಿ ಒಟ್ಟು ಅನುಭವ.' : 'Total years practising Channapatna toy craft.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಪ್ರಮುಖ ಕೌಶಲ್ಯಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)' : 'Key Skills (comma-separated)'}</span>
                  <input value={aSkills} onChange={(e) => setASkills(e.target.value)} placeholder={kn ? 'ಲೇಥ್ ಕೆತ್ತನೆ, ನೈಸರ್ಗಿಕ ಅರಗು, ಜೋಡಣೆ' : 'Lathe turning, Natural lacquer, Toy assembly'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಪರಿಣತಿ ಟ್ಯಾಗ್‌ಗಳಾಗಿ ಕಾಣಿಸುತ್ತದೆ.' : 'Displayed as expertise tags on your profile.'}</span>
                </label>
                <label className="block sm:col-span-2 space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಕಲಾ ಕಥೆ & ಕಾರ್ಯಾಗಾರದ ಹಿನ್ನೆಲೆ *' : 'Craft Story & Workshop Background *'}</span>
                  <textarea required rows={3} value={aBio} onChange={(e) => setABio(e.target.value)} placeholder={kn ? 'ಆಲೆ ಮರ ಆಯ್ಕೆ, ನೈಸರ್ಗಿಕ ಬಣ್ಣ ಮಿಶ್ರಣ ಮತ್ತು ಗೊಂಬೆಗಳ ತಯಾರಿಕೆಯ ಬಗ್ಗೆ ಬರೆಯಿರಿ...' : 'Share how your workshop sources seasoned Aale Mara wood, mixes plant dyes, and finishes each piece...'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಕಲೆ ಮತ್ತು ಬೆಲೆಯ ಮೌಲ್ಯವನ್ನು ಗ್ರಾಹಕರು ಅರಿಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.' : 'Helps buyers appreciate the heritage behind your pricing.'}</span>
                </label>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={uploadingProfilePhoto} className="px-5 py-2.5 text-sm font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] disabled:opacity-50 cursor-pointer">
                    {kn ? 'ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ' : 'Save Storefront Profile'}
                  </button>
                </div>
              </form>
            </section>

            <section className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl text-[#1C1814]">Private Production Batch Log</h2>
                <p className="text-xs text-[#5E5348]">
                  Enter the real costs for one workshop batch. These numbers stay <strong>strictly private</strong> to your account (never shown on public Craft Passports) and help calculate your true per-toy cost.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAction(
                    () =>
                      onLogWorkshopBatch({
                        batchName: bName.trim(),
                        quantity: Number(bQty) || 1,
                        woodCost: Number(bWood) || 0,
                        lacquerCost: Number(bLac) || 0,
                        labourHours: Number(bHrs) || 0,
                        labourRate: Number(bRate) || 0,
                        finishingCost: Number(bFinish) || 0,
                        packagingCost: Number(bPack) || 0,
                        transportCost: Number(bTrans) || 0,
                        overheadCost: Number(bOver) || 0,
                        wastagePct: Number(bWaste) || 0,
                        notes: '',
                      }),
                    kn ? 'ಖಾಸಗಿ ಬ್ಯಾಚ್ ವೆಚ್ಚ ಉಳಿಸಲಾಗಿದೆ.' : 'Private workshop batch logged.',
                  ).then((ok) => {
                    if (ok) setBName('');
                  });
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="block sm:col-span-2 space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಬ್ಯಾಚ್ ಹೆಸರು / ಗೊಂಬೆ ಉಲ್ಲೇಖ *' : 'Batch Name / Toy Reference *'}</span>
                    <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder={kn ? 'ಉದಾ: ನೆಸ್ಟಿಂಗ್ ಗೊಂಬೆಗಳು — ನವೆಂಬರ್ ಬ್ಯಾಚ್' : 'e.g., Nesting Dolls — Nov Batch'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಈ ಖರ್ಚು ಯಾವ ಗೊಂಬೆ ಬ್ಯಾಚ್‌ಗೆ ಸೇರಿದೆ ಎಂದು ಗುರುತಿಸಲು.' : 'Label to identify which toy run these expenses belong to.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಬ್ಯಾಚ್ ಪ್ರಮಾಣ (ಸಂಖ್ಯೆ) *' : 'Batch Quantity (Units) *'}</span>
                    <input required type="number" min={1} value={bQty} onChange={(e) => setBQty(e.target.value)} placeholder="10" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಈ ಬ್ಯಾಚ್‌ನಲ್ಲಿ ತಯಾರಾದ ಒಟ್ಟು ಗೊಂಬೆಗಳು.' : 'Number of finished toys produced in this batch.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ವ್ಯರ್ಥದ ಅಂದಾಜು (%)' : 'Wastage Allowance (%)'}</span>
                    <input type="number" min={0} max={90} value={bWaste} onChange={(e) => setBWaste(e.target.value)} placeholder="8" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಮರ ಬಿರುಕು ಅಥವಾ ಕೆತ್ತನೆ ನಷ್ಟಕ್ಕೆ (ಸಾಮಾನ್ಯ 5–12%).' : 'Buffer for wood cracks & turning loss (typically 5–12%).'}</span>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಮರದ ವೆಚ್ಚ (₹)' : 'Wood / Timber Cost (₹)'}</span>
                    <input type="number" min={0} value={bWood} onChange={(e) => setBWood(e.target.value)} placeholder="1800" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಇಡೀ ಬ್ಯಾಚ್‌ಗೆ ಆಲೆ ಮರದ ಒಟ್ಟು ಖರ್ಚು.' : 'Total seasoned Aale Mara wood cost for the whole batch.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ನೈಸರ್ಗಿಕ ಅರಗು & ಬಣ್ಣಗಳು (₹)' : 'Natural Lacquer & Dyes (₹)'}</span>
                    <input type="number" min={0} value={bLac} onChange={(e) => setBLac(e.target.value)} placeholder="750" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಅರಗು ಕಡ್ಡಿ, ಅರಿಶಿನ, ನೀಲಿ ಮತ್ತು ನೈಸರ್ಗಿಕ ಬಣ್ಣಗಳು.' : 'Total lac sticks, turmeric, indigo & vegetable pigments.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಕೆಲಸದ ಗಂಟೆಗಳು' : 'Artisan Labour Hours'}</span>
                    <input type="number" min={0} step="0.5" value={bHrs} onChange={(e) => setBHrs(e.target.value)} placeholder="16" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಕೆತ್ತನೆ, ಬಣ್ಣ ಮತ್ತು ಜೋಡಣೆಗೆ ತೆಗೆದುಕೊಂಡ ಒಟ್ಟು ಗಂಟೆಗಳು.' : 'Total hours spent turning, colouring & assembling.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ನ್ಯಾಯಯುತ ಕೂಲಿ (₹/ಗಂಟೆ)' : 'Fair Labour Rate (₹/hr)'}</span>
                    <input type="number" min={0} value={bRate} onChange={(e) => setBRate(e.target.value)} placeholder="180" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಪ್ರತಿ ಗಂಟೆಯ ಕೌಶಲ್ಯದ ನ್ಯಾಯಯುತ ಮೌಲ್ಯ.' : 'Value your skilled time fairly per hour worked.'}</span>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಫಿನಿಶಿಂಗ್ & ಪಾಲಿಶ್ (₹)' : 'Finishing & Polishing (₹)'}</span>
                    <input type="number" min={0} value={bFinish} onChange={(e) => setBFinish(e.target.value)} placeholder="300" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಸ್ಯಾಂಡ್ ಪೇಪರ್, ಕೇದಗೆ ಎಲೆ ಪಾಲಿಶ್, ದಾರಗಳು.' : 'Sanding paper, kewra leaf buffing, cords or fittings.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಪ್ಯಾಕೇಜಿಂಗ್ ವೆಚ್ಚ (₹)' : 'Packaging Cost (₹)'}</span>
                    <input type="number" min={0} value={bPack} onChange={(e) => setBPack(e.target.value)} placeholder="350" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಬಾಕ್ಸ್, ಹತ್ತಿ ಚೀಲ ಮತ್ತು QR ಟ್ಯಾಗ್ ಕಾರ್ಡ್‌ಗಳು.' : 'Kraft boxes, cotton pouches, padding & QR tag cards.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಸಾಗಣೆ & ವಿತರಣೆ (₹)' : 'Transport & Delivery (₹)'}</span>
                    <input type="number" min={0} value={bTrans} onChange={(e) => setBTrans(e.target.value)} placeholder="250" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಮರ ತರುವುದು ಮತ್ತು ಗೊಂಬೆ ಕಳುಹಿಸುವ ಖರ್ಚು.' : 'Timber pickup, workshop errands & dispatch freight.'}</span>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ವಿದ್ಯುತ್ & ಇತರೆ ಖರ್ಚು (₹)' : 'Electricity & Overhead (₹)'}</span>
                    <input type="number" min={0} value={bOver} onChange={(e) => setBOver(e.target.value)} placeholder="400" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಲೇಥ್ ವಿದ್ಯುತ್, ಉಪಕರಣಗಳ ನಿರ್ವಹಣೆ ಮತ್ತು ಬಾಡಿಗೆ.' : 'Lathe power, tool sharpening, rent & upkeep share.'}</span>
                  </label>
                </div>

                {/* Live Cost Breakdown Preview */}
                <div className="rounded-xl bg-[#EBE4D6]/60 border border-[#DFD7C8] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#1C1814]">Live Batch Cost Breakdown Preview</p>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('pricing')}
                      className="text-[11px] font-semibold text-[#144D3D] hover:underline cursor-pointer"
                    >
                      Fine-tune markup in Fair Pricing Lab →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                    <div>
                      <p className="text-[#5A4E42]">Wood + Lacquer</p>
                      <p className="font-mono font-semibold tabular-nums text-[#1B1612]">{formatINR(batchPreview.rawMaterialTotal)}</p>
                    </div>
                    <div>
                      <p className="text-[#5A4E42]">Skilled Labour</p>
                      <p className="font-mono font-semibold tabular-nums text-[#1B1612]">{formatINR(batchPreview.labourTotal)}</p>
                    </div>
                    <div>
                      <p className="text-[#5A4E42]">Other Costs</p>
                      <p className="font-mono font-semibold tabular-nums text-[#1B1612]">{formatINR(batchPreview.conversionAndLogisticsTotal)}</p>
                    </div>
                    <div>
                      <p className="text-[#5A4E42]">Wastage ({Number(bWaste) || 0}%)</p>
                      <p className="font-mono font-semibold tabular-nums text-[#1B1612]">{formatINR(batchPreview.wastageAllowance)}</p>
                    </div>
                    <div>
                      <p className="text-[#5A4E42]">True Unit Cost</p>
                      <p className="font-mono font-semibold tabular-nums text-[#134739]">{formatINR(batchPreview.unitCost)}</p>
                    </div>
                    <div>
                      <p className="text-[#5A4E42]">Suggested Retail</p>
                      <p className="font-mono font-semibold tabular-nums text-[#87560A]">{formatINR(batchPreview.recommendedRetailPrice)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DFD5C5]">
                    <span className="text-xs text-[#5A4E42]">
                      Total batch spend: <strong className="font-mono text-[#1B1612]">{formatINR(batchPreview.totalProductionCost)}</strong> · Suggested retail assumes 65% direct markup.
                    </span>
                    <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#144D3D] text-white rounded-lg hover:bg-[#0E3A2E] cursor-pointer">
                      Log Production Batch
                    </button>
                  </div>
                </div>
              </form>

              {workshopRecords.length > 0 && (
                <div className="pt-4 border-t border-[#DFD7C8] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#1C1814]">Saved Batch Cost History</h3>
                    <span className="text-[11px] text-[#5E5348]">All currency values in INR (₹)</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left min-w-[680px]">
                      <thead className="text-[#5E5348] bg-[#EBE4D6]/50 border-y border-[#DFD7C8]">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Batch Name</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Qty (Units)</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Wood + Lac (₹)</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Labour (₹)</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Other Costs (₹)</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Wastage</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Total Cost (₹)</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Unit Cost (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBE4D6]">
                        {workshopRecords.map((r) => {
                          const materialCost = (r.woodCost || 0) + (r.lacquerCost || 0);
                          const labourCost = Math.round((r.labourHours || 0) * (r.labourRate || 0));
                          const otherCosts =
                            (r.finishingCost || 0) +
                            (r.packagingCost || 0) +
                            (r.transportCost || 0) +
                            (r.overheadCost || 0);
                          return (
                            <tr key={r.id} className="hover:bg-[#EBE4D6]/25">
                              <td className="py-2.5 px-3 font-medium text-[#1C1814]">
                                {r.batchName}
                                <span className="block text-[10px] font-normal text-[#5A4E42]">
                                  {r.labourHours} hrs @ {formatINR(r.labourRate)}/hr
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.quantity}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(materialCost)}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(labourCost)}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(otherCosts)}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.wastagePct ?? 0}%</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">{formatINR(r.totalCost)}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#134739]">{formatINR(r.unitCost)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'products' && !isBuyer && (
          <div className="space-y-6">
            <section className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl text-[#1C1814] flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#144D3D]" />
                  Add Product & Generate Craft Passport
                </h2>
                <p className="text-xs text-[#5E5348]">
                  Every published product receives a public QR Craft Passport showing origin, material, and artisan identity. Private cost logs are never shared publicly.
                </p>
              </div>
              {!myArtisan && (
                <div className="text-xs text-[#8C5B0B] bg-[#C27E14]/10 border border-[#C27E14]/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span>
                    {kn
                      ? 'ಗೊಂಬೆಯನ್ನು ಪ್ರಕಟಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ.'
                      : 'Please save your workshop profile first before publishing a toy.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('workshop')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#B33B22] text-white font-semibold hover:bg-[#96301B] cursor-pointer whitespace-nowrap"
                  >
                    {kn ? 'ಪ್ರೊಫೈಲ್ ತೆರೆಯಿರಿ' : 'Go to Workshop Profile'}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const resolvedCategory =
                    pCat === 'Others' && pCustomCat.trim()
                      ? `Others: ${pCustomCat.trim()}`.slice(0, 80)
                      : pCat;
                  void runAction(
                    () =>
                      onCreateProduct({
                        name: pName.trim(),
                        category: resolvedCategory,
                        material: pMat.trim(),
                        dimensions: pDim.trim(),
                        description: pDesc.trim(),
                        imageUrl: pImg.trim() || IMAGES.nestingDolls,
                        sellingPrice: Number(pPrice) || 100,
                        stock: Number(pStock) || 0,
                        isPublished: true,
                      }),
                    kn
                      ? 'ಗೊಂಬೆ ಮತ್ತು QR ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್ ಪ್ರಕಟಿಸಲಾಗಿದೆ.'
                      : 'Product published with public Craft Passport.',
                  ).then((ok) => {
                    if (ok) {
                      setPName('');
                      setPCustomCat('');
                    }
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಗೊಂಬೆಯ ಹೆಸರು *' : 'Product Name *'}</span>
                  <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder={kn ? 'ಉದಾ: 5-ಪೀಸ್ ನೈಸರ್ಗಿಕ ಅರಗು ನೆಸ್ಟಿಂಗ್ ಗೊಂಬೆಗಳು' : 'e.g., 5-Piece Natural Lacquer Nesting Dolls'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಗ್ರಾಹಕರಿಗೆ ಕಾಣಿಸುವ ಹೆಸರು.' : 'Clear title buyers see on the marketplace.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಗೊಂಬೆಯ ಪ್ರಕಾರ / ವರ್ಗ *' : 'Product Category / Type *'}</span>
                  <select value={pCat} onChange={(e) => setPCat(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]">
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>{localizeCategory(lang, c)}</option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಪಟ್ಟಿಯಲ್ಲಿಲ್ಲದಿದ್ದರೆ “ಇತರೆ” ಆಯ್ಕೆ ಮಾಡಿ.' : 'Choose “Others” if your craft doesn’t fit the listed types.'}</span>
                </label>
                {pCat === 'Others' && (
                  <label className="block sm:col-span-2 space-y-1">
                    <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ನಿರ್ದಿಷ್ಟ ಗೊಂಬೆ ಪ್ರಕಾರ (ಐಚ್ಛಿಕ)' : 'Specify Custom Product Type (Optional)'}</span>
                    <input
                      maxLength={70}
                      value={pCustomCat}
                      onChange={(e) => setPCustomCat(e.target.value)}
                      placeholder={kn ? 'ಉದಾ: ಮರದ ಚಮಚಗಳು, ಕೀಚೈನ್, ಪೂಜಾ ತಟ್ಟೆ' : 'e.g., Wooden Kitchen Cutlery, Keychains, Pooja Thali, Desk Organiser'}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#C27E14]/60 rounded-lg focus:outline-none focus:border-[#134739]"
                    />
                    <span className="block text-[11px] text-[#5D5044]">{kn ? 'ನಿಮ್ಮ ಪಟ್ಟಿ ಮತ್ತು ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.' : 'Shown to buyers alongside “Others” on your listing and Craft Passport.'}</span>
                  </label>
                )}
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಮುಖ್ಯ ವಸ್ತು & ಫಿನಿಶ್ *' : 'Primary Material & Finish *'}</span>
                  <input required value={pMat} onChange={(e) => setPMat(e.target.value)} placeholder={kn ? 'ಉದಾ: ಆಲೆ ಮರ & ನೈಸರ್ಗಿಕ ಅರಗು' : 'e.g., Aale Mara & natural lac'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್‌ನ ವಸ್ತು ವಿವರದಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.' : 'Shown on the Craft Passport material record.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಅಳತೆ *' : 'Size / Dimensions *'}</span>
                  <input required value={pDim} onChange={(e) => setPDim(e.target.value)} placeholder={kn ? 'ಉದಾ: 16 ಸೆಂ.ಮೀ ಎತ್ತರ × 7 ಸೆಂ.ಮೀ ಅಗಲ' : 'e.g., 16 cm tall × 7 cm wide'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಅತಿ ದೊಡ್ಡ ತುಣುಕಿನ ಅಂದಾಜು ಅಳತೆ.' : 'Approximate dimensions of the largest piece.'}</span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಮಾರಾಟ ಬೆಲೆ (₹) *' : 'Approved Selling Price (₹) *'}</span>
                  <input required type="number" min={1} value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="1200" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">
                    {kn ? 'ಅಂತಿಮ ಗ್ರಾಹಕ ಬೆಲೆ. ' : 'Final buyer price. '}
                    <button type="button" onClick={() => onNavigateTab('pricing')} className="text-[#134739] font-semibold hover:underline cursor-pointer">
                      {kn ? 'ಮೊದಲು ಬೆಲೆ ಲೆಕ್ಕ ಪರಿಶೀಲಿಸಿ →' : 'Check Fair Pricing Lab first →'}
                    </button>
                  </span>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ಲಭ್ಯವಿರುವ ದಾಸ್ತಾನು (ಸಂಖ್ಯೆ) *' : 'Initial Available Stock (Units) *'}</span>
                  <input required type="number" min={0} value={pStock} onChange={(e) => setPStock(e.target.value)} placeholder="10" className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಆರ್ಡರ್ ಬಂದಾಗ ತಾನಾಗಿಯೇ ಕಡಿಮೆಯಾಗುತ್ತದೆ.' : 'Automatically decreases whenever an order is placed.'}</span>
                </label>

                {/* Product Picture Picker (Upload Photo, Preset, or Custom URL + Live Preview) */}
                <div className="sm:col-span-2 rounded-xl bg-[#FAF4E8] border border-[#E2D4BA] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E1711] inline-flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#134739]" />
                      {kn ? 'ಗೊಂಬೆಯ ಫೋಟೋ *' : 'Product Picture *'}
                    </span>
                    <span className="text-[11px] text-[#5D5044]">
                      {pImgSource === 'uploaded'
                        ? kn ? 'ಸ್ವಂತ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಆಗಿದೆ' : 'Custom photo uploaded'
                        : pImgSource === 'url'
                          ? kn ? 'ಚಿತ್ರದ ಲಿಂಕ್ ಬಳಸಲಾಗಿದೆ' : 'Custom image URL'
                          : kn ? 'ಸ್ಟುಡಿಯೋ ಮಾದರಿ ಫೋಟೋ' : 'Studio preset selected'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-4 aspect-[4/3] bg-[#FFFDF8] border border-[#E2D4BA] rounded-lg overflow-hidden">
                      <SafeImage
                        src={pImg}
                        alt={pName || (kn ? 'ಗೊಂಬೆ ಫೋಟೋ ಮುನ್ನೋಟ' : 'Product photo preview')}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="md:col-span-8 space-y-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] transition-colors cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingImg ? (kn ? 'ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ...' : 'Uploading photo...') : kn ? 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload Product Photo'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={uploadingImg}
                            onChange={(e) => void handlePhotoFileChange(e)}
                            className="sr-only"
                          />
                        </label>
                        <span className="text-[11px] text-[#5D5044]">
                          {kn
                            ? 'ನಿಮ್ಮ ಫೋನ್ ಅಥವಾ ಕಂಪ್ಯೂಟರ್‌ನಿಂದ JPG, PNG, ಅಥವಾ WebP ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಿ.'
                            : 'JPG, PNG, or WebP from your computer or phone. Automatically resized for fast loading.'}
                        </span>
                      </div>
                      {uploadErr && (
                        <p className="text-xs text-[#B33B22] font-medium">{uploadErr}</p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[#5D5044]">{kn ? 'ಅಥವಾ ಸ್ಟುಡಿಯೋ ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಿ' : 'Or choose a Studio Preset'}</span>
                          <select
                            value={pImgSource === 'preset' ? pImg : ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                setPImg(e.target.value);
                                setPImgSource('preset');
                                setUploadErr(null);
                              }
                            }}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]"
                          >
                            {pImgSource !== 'preset' && (
                              <option value="">{kn ? 'ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೋಟೋ ಇರಲಿ' : 'Keep uploaded / custom picture'}</option>
                            )}
                            <option value={IMAGES.nestingDolls}>{kn ? 'ಮಾದರಿ: ನೆಸ್ಟಿಂಗ್ ಗೊಂಬೆಗಳು' : 'Studio Photo: Nesting Dolls'}</option>
                            <option value={IMAGES.rockingHorse}>{kn ? 'ಮಾದರಿ: ತೂಗುವ ಕುದುರೆ' : 'Studio Photo: Rocking Horse'}</option>
                            <option value={IMAGES.woodenTrain}>{kn ? 'ಮಾದರಿ: ಮರದ ರೈಲು' : 'Studio Photo: Wooden Pull Train'}</option>
                            <option value={IMAGES.spinningTops}>{kn ? 'ಮಾದರಿ: ಬುಗುರಿಗಳ ಸೆಟ್' : 'Studio Photo: Spinning Tops Set'}</option>
                            <option value={IMAGES.elephantPair}>{kn ? 'ಮಾದರಿ: ಆನೆಗಳ ಜೋಡಿ' : 'Studio Photo: Carved Elephant Pair'}</option>
                            <option value={IMAGES.abacusLearning}>{kn ? 'ಮಾದರಿ: ಅಬ್ಯಾಕಸ್' : 'Studio Photo: Lacquered Wooden Abacus'}</option>
                            <option value={IMAGES.spiceBox}>{kn ? 'ಮಾದರಿ: ಮಸಾಲೆ ಬಟ್ಟಲು' : 'Studio Photo: Lidded Storage Bowl'}</option>
                            <option value={IMAGES.maracaRattle}>{kn ? 'ಮಾದರಿ: ಮಕ್ಕಳ ರ್‍ಯಾಟಲ್' : 'Studio Photo: Sensory Baby Rattle'}</option>
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[#5D5044]">{kn ? 'ಅಥವಾ ಚಿತ್ರದ ಲಿಂಕ್ ಅಂಟಿಸಿ' : 'Or paste Image URL (max 500 chars)'}</span>
                          <input
                            type="url"
                            maxLength={500}
                            value={pImgSource === 'url' ? pImg : ''}
                            onChange={(e) => {
                              setPImg(e.target.value);
                              setPImgSource(e.target.value.trim() ? 'url' : 'preset');
                            }}
                            placeholder="https://example.com/toy-photo.jpg"
                            className="w-full px-3 py-2 text-xs bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <label className="block sm:col-span-2 space-y-1">
                  <span className="text-xs font-semibold text-[#1E1711]">{kn ? 'ವಿವರಣೆ & ಆರೈಕೆ ಸಲಹೆ' : 'Description & Finish Details'}</span>
                  <textarea rows={2} value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder={kn ? 'ವಯಸ್ಸಿನ ಸೂಕ್ತತೆ, ಅರಿಶಿನ-ನೀಲಿ ನೈಸರ್ಗಿಕ ಬಣ್ಣಗಳು ಮತ್ತು ಆರೈಕೆ ಸಲಹೆ ಬರೆಯಿರಿ...' : 'Describe age suitability, dye sources (turmeric, indigo, lac), and care tips...'} className="w-full px-3 py-2 text-sm bg-white border border-[#E2D4BA] rounded-lg focus:outline-none focus:border-[#134739]" />
                  <span className="block text-[11px] text-[#5D5044]">{kn ? 'ಗ್ರಾಹಕರ ವಿಶ್ವಾಸಕ್ಕಾಗಿ ಗೊಂಬೆ ಪುಟದಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.' : 'Shown on the public product page to build buyer trust.'}</span>
                </label>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={!myArtisan || uploadingImg}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] disabled:opacity-50 cursor-pointer"
                  >
                    {kn ? 'ಗೊಂಬೆಯನ್ನು ಪ್ರಕಟಿಸಿ' : 'Publish Listing'}
                  </button>
                </div>
              </form>
            </section>

            <section className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-[#DFD7C8] bg-[#EBE4D6]/45 text-xs text-[#5E5348]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Product</th>
                    <th className="py-3 px-4 font-semibold text-right">Price (₹)</th>
                    <th className="py-3 px-4 font-semibold text-right">Available Stock</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE4D6]">
                  {myProducts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center space-y-2">
                        <EmptyToysGraphic />
                        <p className="text-sm font-medium text-[#1E1711]">
                          {kn ? 'ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ಗೊಂಬೆಗಳಿಲ್ಲ.' : 'No listings created under your account yet.'}
                        </p>
                        <p className="text-xs text-[#5E5348]">
                          {kn
                            ? 'ಮೇಲಿನ ಫಾರ್ಮ್ ಬಳಸಿ ನಿಮ್ಮ ಮೊದಲ ಗೊಂಬೆಯನ್ನು ಸೇರಿಸಿ ಮತ್ತು QR ಪಾಸ್‌ಪೋರ್ಟ್ ಪಡೆಯಿರಿ.'
                            : 'Use the form above to add your first toy and generate a QR Craft Passport.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    myProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-medium text-[#1B1612]">{p.name}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(p.sellingPrice)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums space-x-2 whitespace-nowrap">
                          <button type="button" onClick={() => onAdjustStock(p, -1, 'Adjustment')} className="text-xs px-1.5 border border-[#DFD7C8] rounded hover:bg-[#EBE4D6] cursor-pointer">-</button>
                          <span className={p.stock === 0 ? 'text-[#B34229] font-semibold' : ''}>{p.stock}</span>
                          <button type="button" onClick={() => onAdjustStock(p, 5, 'Restock')} className="text-xs px-1.5 border border-[#DFD7C8] rounded hover:bg-[#EBE4D6] cursor-pointer">+5</button>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <button type="button" onClick={() => onTogglePublish(p)} className="font-medium text-[#144D3D] hover:underline cursor-pointer">
                            {p.isPublished ? 'Published' : 'Unpublished'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                          <button type="button" onClick={() => onOpenPassport(p.passportId)} title="Open Craft Passport" className="text-[#144D3D] cursor-pointer">
                            <QrCode className="w-4 h-4 inline" />
                          </button>
                          <button type="button" onClick={() => onDeleteProduct(p)} title="Delete product" className="text-[#5E5348] hover:text-[#B34229] cursor-pointer">
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {activeTab === 'orders' && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-[#1C1814]">
              {isBuyer ? (kn ? 'ನನ್ನ ಆರ್ಡರ್‌ಗಳು' : 'My Orders') : t('workspaceOrders')}
            </h2>
            {orders.length === 0 ? (
              <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-10 text-center space-y-2">
                <EmptyOrdersGraphic />
                <p className="text-sm font-medium text-[#1E1711]">
                  {kn ? 'ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್‌ಗಳಿಲ್ಲ.' : 'No simulated orders placed or received yet.'}
                </p>
                <p className="text-xs text-[#5E5348]">
                  {kn
                    ? 'ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿದ ತಕ್ಷಣ ಅವು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.'
                    : 'Orders placed from the Marketplace will appear here with live status updates.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const isArtisanOrder = order.artisanOwnerIds.includes(user.uid);
                  return (
                    <div key={order.id} className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#1C1814]">Order {order.id}</p>
                          <p className="text-xs text-[#5E5348]">
                            {order.buyerName} · {order.shippingCity}
                            {order.paymentMethodLabel ? ` · ${order.paymentMethodLabel}` : ' · Simulated order'}
                            {order.promoCode ? ` · Promo ${order.promoCode}` : ''}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#134739]">
                          {formatINR(order.totalAmount)} · <span>{STATUS_LABELS[order.status]?.[lang] ?? order.status}</span>
                        </span>
                      </div>
                      <p className="text-xs text-[#5E5348]">
                        {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(' · ')}
                      </p>
                      {isArtisanOrder && !['delivered', 'cancelled'].includes(order.status) && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EBE4D6]">
                          {(['confirmed', 'crafting', 'shipped', 'delivered'] as OrderStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateOrderStatus(order.id, st)}
                              className="px-3 py-1 text-xs border border-[#DFD7C8] rounded-lg hover:bg-[#EBE4D6] capitalize cursor-pointer"
                            >
                              Mark {st}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'wishlist' && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-[#1C1814]">
              {isBuyer ? (kn ? 'ಇಷ್ಟದ ಪಟ್ಟಿ' : 'Saved Favourites') : t('workspaceWishlist')}
            </h2>
            {wishlistProducts.length === 0 ? (
              <div className="bg-[#FFFDF9] border border-[#DFD7C8] rounded-xl p-10 text-center space-y-2">
                <EmptySavedGraphic />
                <p className="text-sm font-medium text-[#1E1711]">
                  {kn ? 'ನಿಮ್ಮ ಇಷ್ಟದ ಪಟ್ಟಿ ಖಾಲಿಯಿದೆ.' : 'Your saved wishlist is empty.'}
                </p>
                <p className="text-xs text-[#5E5348]">
                  {kn
                    ? 'ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಯಾವುದಾದರೂ ಗೊಂಬೆಯ ಹೃದಯ ಚಿಹ್ನೆಯನ್ನು ಒತ್ತಿ ಉಳಿಸಿ.'
                    : 'Click the heart icon on any marketplace listing to save favourites here.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {wishlistProducts.map((p) => {
                  const available = Math.max(0, p.stock - p.reservedStock);
                  return (
                    <div key={p.id} className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-xl p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1B1612] truncate">{localizeText(lang, p.name, p.nameKn)}</p>
                        <p className="text-xs text-[#5A4E42]">
                          {localizeCategory(lang, p.category)} ·{' '}
                          <span className="font-mono tabular-nums">{formatINR(p.sellingPrice)}</span> ·{' '}
                          <span className={available === 0 ? 'text-[#A93F28]' : 'text-[#134739]'}>
                            {available === 0 ? t('outOfStock') : `${available} ${t('inStock')}`}
                          </span>
                        </p>
                      </div>
                      {getCartQty && onUpdateCartQty ? (
                        <CartStepperButton
                          lang={lang}
                          quantity={getCartQty(p.id)}
                          maxStock={available}
                          productName={localizeText(lang, p.name, p.nameKn)}
                          size="sm"
                          onAdd={() => onAddToBag(p)}
                          onUpdateQty={(delta) => onUpdateCartQty(p, delta)}
                        />
                      ) : (
                        <button
                          type="button"
                          disabled={available === 0}
                          onClick={() => onAddToBag(p)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#134739] text-white rounded-lg hover:bg-[#0D352A] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                        >
                          {available === 0 ? t('outOfStock') : t('addToBag')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
