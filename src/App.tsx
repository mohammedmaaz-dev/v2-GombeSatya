import { useEffect, useMemo, useRef, useState } from 'react';
import { Accessibility, Menu, ShoppingBag, Sparkles, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { calculateFairPricing, type PricingInputs } from './lib/pricing';
import {
  ARTISAN_SCHEMES,
  DEMO_ARTISANS,
  DEMO_MARKET_OBSERVATIONS,
  DEMO_PASSPORTS,
  DEMO_PRODUCTS,
  IMAGES,
  KNOWLEDGE_ARTICLES,
} from './data/seedCatalog';
import type {
  AppView,
  ArtisanProfile,
  AuditLog,
  CertificationRecord,
  ContactInquiry,
  CraftPassport,
  Language,
  MarketObservation,
  Order,
  OrderItem,
  OrderStatus,
  PricingScenario,
  Product,
  Review,
  UserProfile,
  UserRole,
  VerificationStatus,
  WorkshopRecord,
} from './types/domain';
import { localizeText, STATUS_LABELS, useT } from './lib/i18n';
import { formatINR, round2 } from './lib/format';
import {
  applyAccessibilityPrefs,
  loadAccessibilityPrefs,
  saveAccessibilityPrefs,
  type AccessibilityPrefs,
} from './lib/accessibility';
import { HomeView } from './components/HomeView';
import { WelcomeView } from './components/WelcomeView';
import { MarketplaceView } from './components/MarketplaceView';
import { ProductDetailView } from './components/ProductDetailView';
import { StorefrontView } from './components/StorefrontView';
import { CraftPassportView } from './components/CraftPassportView';
import { KnowledgeView } from './components/KnowledgeView';
import { SchemesView } from './components/SchemesView';
import { PricingLabView } from './components/PricingLabView';
import { MarketIntelligenceView } from './components/MarketIntelligenceView';
import { GombeSaathiView } from './components/GombeSaathiView';
import { CertificationsHubView } from './components/CertificationsHubView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { WorkspaceView } from './components/WorkspaceView';
import { AuthModal } from './components/AuthModal';
import { ProfileModal } from './components/ProfileModal';
import { CartDrawer } from './components/CartDrawer';
import { AccessibilityPanel } from './components/AccessibilityPanel';
import { SafeImage } from './components/SafeImage';
import { ArtisanStudioBar, type WorkspaceSubTab } from './components/ArtisanStudioBar';
import { ContactView } from './components/ContactView';
import { GombeBrandMark } from './components/GombeBrandMark';
import { ScrollProgressBar } from './components/ScrollEffects';
import { ArtisanTutorialPlayer } from './components/ArtisanTutorialPlayer';
import { IntroSplash } from './components/IntroSplash';
import { AuthTransitionOverlay } from './components/AuthTransitionOverlay';
import { playFlagChime, playVerifyChime } from './lib/sounds';

const makeId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const INITIAL_PRICING_INPUTS: PricingInputs = {
  woodCost: 2200,
  lacquerCost: 950,
  labourHours: 18,
  labourRate: 180,
  finishingCost: 350,
  packagingCost: 420,
  transportCost: 280,
  overheadCost: 450,
  wastagePct: 8,
  quantity: 10,
  desiredMarkupPct: 65,
  sellingPriceOverride: undefined,
};

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('gombesatya_lang_v3');
      return saved === 'kn' ? 'kn' : 'en';
    } catch {
      return 'en';
    }
  });
  const t = useT(lang);

  const [a11yOpen, setA11yOpen] = useState(false);
  const [a11yPrefs, setA11yPrefs] = useState<AccessibilityPrefs>(() => loadAccessibilityPrefs());
  const [suggestedFairPrice, setSuggestedFairPrice] = useState<number | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceSubTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchSeed, setSearchSeed] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedArtisanId, setSelectedArtisanId] = useState<string | null>(null);
  const [selectedPassportId, setSelectedPassportId] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const demoTokenRef = useRef<string | null>(null);
  const postAuthTargetRef = useRef<AppView | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authTransition, setAuthTransition] = useState<{ mode: 'login' | 'logout'; message?: string } | null>(null);
  const authTransitionTimerRef = useRef<number | null>(null);
  const [skipIntroForPassport] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).has('passport');
    } catch {
      return false;
    }
  });

  const playAuthTransition = (mode: 'login' | 'logout', message?: string, durationMs = 820) => {
    if (authTransitionTimerRef.current) {
      window.clearTimeout(authTransitionTimerRef.current);
    }
    setAuthTransition({ mode, message });
    authTransitionTimerRef.current = window.setTimeout(() => {
      setAuthTransition(null);
      authTransitionTimerRef.current = null;
    }, durationMs);
  };

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<OrderItem[]>([]);

  // Data collections (live Firestore merged cleanly with labeled demo reference catalog)
  const [liveArtisans, setLiveArtisans] = useState<ArtisanProfile[]>([]);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [livePassports, setLivePassports] = useState<CraftPassport[]>([]);
  const [liveObservations, setLiveObservations] = useState<MarketObservation[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [workshopRecords, setWorkshopRecords] = useState<WorkshopRecord[]>([]);
  const [scenarios, setScenarios] = useState<PricingScenario[]>([]);
  const [certifications, setCertifications] = useState<CertificationRecord[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [stockDeltas, setStockDeltas] = useState<Record<string, number>>({});
  const [pricingInputs, setPricingInputs] = useState<PricingInputs>(INITIAL_PRICING_INPUTS);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    applyAccessibilityPrefs(a11yPrefs, lang);
    saveAccessibilityPrefs(a11yPrefs);
    try {
      window.localStorage.setItem('gombesatya_lang_v3', lang);
    } catch {
      // ignore storage errors
    }
  }, [a11yPrefs, lang]);

  const showToast = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(null), 2800);
  };

  const setDemoSessionToken = (token: string | null) => {
    demoTokenRef.current = token;
  };

  const openAuthModal = () => {
    setAuthError(null);
    setAuthOpen(true);
  };

  const clearPrivateState = () => {
    setWorkshopRecords([]);
    setScenarios([]);
    setCertifications([]);
    setOrders([]);
    setWishlistIds(new Set());
    setMyProducts([]);
    setInquiries([]);
    setAuditLogs([]);
  };

  const demoFetch = async (url: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (demoTokenRef.current) {
      headers.Authorization = `Bearer ${demoTokenRef.current}`;
    }
    return fetch(url, { ...init, headers });
  };

  const hydrateDemoData = async (token: string) => {
    const res = await fetch('/api/demo/data', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      wishlist?: string[];
      orders?: Order[];
      scenarios?: PricingScenario[];
      workshopRecords?: WorkshopRecord[];
      myProducts?: Product[];
      certifications?: CertificationRecord[];
      inquiries?: ContactInquiry[];
      auditLogs?: AuditLog[];
    };
    setWishlistIds(new Set(data.wishlist ?? []));
    setOrders(data.orders ?? []);
    setScenarios(data.scenarios ?? []);
    setWorkshopRecords(data.workshopRecords ?? []);
    setMyProducts(data.myProducts ?? []);
    setCertifications(data.certifications ?? []);
    setInquiries(data.inquiries ?? []);
    setAuditLogs(data.auditLogs ?? []);
  };

  // Boot connection check & handle ?passport=<id> QR deep links
  useEffect(() => {
    void testConnection();
    const params = new URLSearchParams(window.location.search);
    const passportParam = params.get('passport');
    if (passportParam) {
      setSelectedPassportId(passportParam);
      setView('passport');
    }
  }, []);

  // Load public catalog collections (Firestore + persisted local demo store) once on mount
  useEffect(() => {
    const loadPublic = async () => {
      let localArt: ArtisanProfile[] = [];
      let localProd: Product[] = [];
      let localObs: MarketObservation[] = [];
      let localPass: CraftPassport[] = [];
      let localRev: Review[] = [];

      try {
        const res = await fetch('/api/demo/public');
        if (res.ok) {
          const data = (await res.json()) as {
            artisans?: ArtisanProfile[];
            products?: Product[];
            observations?: MarketObservation[];
            passports?: CraftPassport[];
            reviews?: Review[];
            stockDeltas?: Record<string, number>;
          };
          localArt = data.artisans ?? [];
          localProd = data.products ?? [];
          localObs = data.observations ?? [];
          localPass = data.passports ?? [];
          localRev = data.reviews ?? [];
          if (data.stockDeltas && typeof data.stockDeltas === 'object') {
            setStockDeltas(data.stockDeltas);
          }
        }
      } catch (err) {
        console.warn('Local demo store public load notice:', err);
      }

      try {
        const [artSnap, prodSnap, obsSnap, passSnap, revSnap] = await Promise.all([
          getDocs(query(collection(db, 'artisans'), limit(40))),
          getDocs(query(collection(db, 'products'), where('isPublished', '==', true), limit(60))),
          getDocs(query(collection(db, 'marketObservations'), limit(60))),
          getDocs(query(collection(db, 'craftPassports'), limit(60))),
          getDocs(query(collection(db, 'reviews'), limit(60))),
        ]);
        setLiveArtisans([
          ...localArt,
          ...artSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ArtisanProfile, 'id'>) })),
        ]);
        setLiveProducts([
          ...localProd,
          ...prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })),
        ]);
        setLiveObservations([
          ...localObs,
          ...obsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketObservation, 'id'>) })),
        ]);
        setLivePassports([
          ...localPass,
          ...passSnap.docs.map((d) => d.data() as CraftPassport),
        ]);
        setReviews([
          ...localRev,
          ...revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })),
        ]);
      } catch (err) {
        console.warn('Public Firestore load notice:', err);
        setLiveArtisans(localArt);
        setLiveProducts(localProd);
        setLiveObservations(localObs);
        setLivePassports(localPass);
        setReviews(localRev);
      }
    };
    void loadPublic();
  }, []);

  // Auth listener (skips clearing when an in-memory demo session is active)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (!demoTokenRef.current) {
          setUser(null);
          clearPrivateState();
        }
        setAuthReady(true);
        return;
      }
      setDemoSessionToken(null);
      try {
        const ref = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUser({ ...data, authMode: 'google' });
          setLang(data.language || 'en');
          setWorkspaceTab(data.role === 'customer' ? 'orders' : 'dashboard');
        } else {
          // Check /admins/{uid} doc rather than hardcoding any personal email in source code
          let role: UserRole = 'customer';
          try {
            const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
            if (adminSnap.exists()) role = 'admin';
          } catch {
            role = 'customer';
          }
          const created: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'GombeSatya User',
            role,
            language: lang,
          };
          await setDoc(ref, { ...created, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          setUser({ ...created, authMode: 'google' });
          setWorkspaceTab(role === 'customer' ? 'orders' : 'dashboard');
        }
      } catch (error) {
        console.error('User profile fetch error:', error);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load private authenticated records once a Google user is resolved
  useEffect(() => {
    if (!authReady || !user || user.authMode === 'demo') return;
    const loadPrivate = async () => {
      try {
        const [myProdSnap, wrSnap, scSnap, certSnap, wishSnap, buyerOrdersSnap, artisanOrdersSnap] =
          await Promise.all([
            getDocs(query(collection(db, 'products'), where('ownerId', '==', user.uid), limit(50))),
            getDocs(query(collection(db, 'workshopRecords'), where('ownerId', '==', user.uid), limit(50))),
            getDocs(query(collection(db, 'pricingScenarios'), where('ownerId', '==', user.uid), limit(50))),
            user.role === 'admin'
              ? getDocs(query(collection(db, 'certifications'), limit(50)))
              : getDocs(query(collection(db, 'certifications'), where('ownerId', '==', user.uid), limit(50))),
            getDocs(query(collection(db, 'wishlists'), where('ownerId', '==', user.uid), limit(50))),
            getDocs(query(collection(db, 'orders'), where('buyerId', '==', user.uid), limit(50))),
            getDocs(query(collection(db, 'orders'), where('artisanOwnerIds', 'array-contains', user.uid), limit(50))),
          ]);

        setMyProducts(myProdSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        setWorkshopRecords(wrSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkshopRecord, 'id'>) })));
        setScenarios(scSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PricingScenario, 'id'>) })));
        setCertifications(certSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificationRecord, 'id'>) })));
        setWishlistIds(new Set(wishSnap.docs.map((d) => (d.data() as { productId: string }).productId)));

        const orderMap = new Map<string, Order>();
        for (const d of [...buyerOrdersSnap.docs, ...artisanOrdersSnap.docs]) {
          orderMap.set(d.id, { id: d.id, ...(d.data() as Omit<Order, 'id'>) });
        }
        setOrders(Array.from(orderMap.values()));

        if (user.role === 'admin') {
          const [auditSnap, allOrdersSnap] = await Promise.all([
            getDocs(query(collection(db, 'auditLogs'), limit(40))),
            getDocs(query(collection(db, 'orders'), limit(60))),
          ]);
          setAuditLogs(auditSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })));
          const adminOrdersMap = new Map<string, Order>();
          for (const d of allOrdersSnap.docs) {
            adminOrdersMap.set(d.id, { id: d.id, ...(d.data() as Omit<Order, 'id'>) });
          }
          setOrders(Array.from(adminOrdersMap.values()));
        }
      } catch (err) {
        console.warn('Private Firestore load notice:', err);
      }
    };
    void loadPrivate();
  }, [authReady, user?.uid, user?.role, user?.authMode]);

  const artisans = useMemo(() => [...liveArtisans, ...DEMO_ARTISANS], [liveArtisans]);
  const products = useMemo(() => {
    const adjustedDemo = DEMO_PRODUCTS.map((p) => {
      const sold = stockDeltas[p.id] ?? 0;
      return sold > 0 ? { ...p, stock: Math.max(0, p.stock - sold) } : p;
    });
    return [...liveProducts, ...adjustedDemo];
  }, [liveProducts, stockDeltas]);
  // Admin sees ALL server products (including Hidden/unpublished ones) + reference catalog, deduplicated
  const adminProducts = useMemo(() => {
    const byId = new Map<string, Product>();
    for (const p of myProducts) byId.set(p.id, p);
    for (const p of liveProducts) if (!byId.has(p.id)) byId.set(p.id, p);
    for (const p of DEMO_PRODUCTS) {
      if (!byId.has(p.id)) {
        const sold = stockDeltas[p.id] ?? 0;
        byId.set(p.id, sold > 0 ? { ...p, stock: Math.max(0, p.stock - sold) } : p);
      }
    }
    return Array.from(byId.values());
  }, [myProducts, liveProducts, stockDeltas]);
  const liveProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of myProducts) ids.add(p.id);
    for (const p of liveProducts) ids.add(p.id);
    return ids;
  }, [myProducts, liveProducts]);
  const liveObservationIds = useMemo(() => new Set(liveObservations.map((o) => o.id)), [liveObservations]);
  const observations = useMemo(() => [...liveObservations, ...DEMO_MARKET_OBSERVATIONS], [liveObservations]);
  const passports = useMemo(() => [...livePassports, ...DEMO_PASSPORTS], [livePassports]);
  const myArtisan = useMemo(
    () => (user ? liveArtisans.find((a) => a.ownerId === user.uid) ?? null : null),
    [liveArtisans, user],
  );

  const applyDemoSession = async (res: Response, welcomeMsg: string) => {
    const body = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!res.ok || !body.token || !body.user) {
      throw new Error(body.error || 'Authentication failed.');
    }
    setDemoSessionToken(body.token);
    setUser({ ...body.user, authMode: 'demo' });
    setLang(body.user.language || 'en');
    setWorkspaceTab(body.user.role === 'customer' ? 'orders' : 'dashboard');
    await hydrateDemoData(body.token);
    setAuthOpen(false);
    playAuthTransition(
      'login',
      body.user.role === 'artisan'
        ? lang === 'kn'
          ? 'ಕುಶಲಕರ್ಮಿ ಸ್ಟುಡಿಯೋ ತೆರೆಯುತ್ತಿದೆ...'
          : 'Opening Artisan Studio...'
        : body.user.role === 'admin'
          ? lang === 'kn'
            ? 'ಸಹಕಾರಿ ಡೆಸ್ಕ್ ತೆರೆಯುತ್ತಿದೆ...'
            : 'Opening Cooperative Desk...'
          : lang === 'kn'
            ? 'ನಿಮ್ಮ ಖಾತೆ ತೆರೆಯುತ್ತಿದೆ...'
            : 'Welcome to GombeSatya!',
    );
    const pendingTarget = postAuthTargetRef.current;
    postAuthTargetRef.current = null;
    if (pendingTarget === 'workspace' && body.user.role !== 'customer') {
      setWorkspaceTab('dashboard');
      setView('workspace');
    } else if (pendingTarget === 'admin' && body.user.role === 'admin') {
      setView('admin');
    } else {
      setView('welcome');
    }
    showToast(welcomeMsg);
  };

  const handleGoogleSignIn = async (desiredRole: Exclude<UserRole, 'admin'>) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      setDemoSessionToken(null);
      const cred = await signInWithGoogle();
      const fbUser = cred.user;
      const ref = doc(db, 'users', fbUser.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        let assignedRole: UserRole = desiredRole;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
          if (adminSnap.exists()) assignedRole = 'admin';
        } catch {
          assignedRole = desiredRole;
        }
        const profile: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'GombeSatya User',
          role: assignedRole,
          language: lang,
        };
        await setDoc(ref, { ...profile, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        setUser({ ...profile, authMode: 'google' });
        setWorkspaceTab(profile.role === 'customer' ? 'orders' : 'dashboard');
      }
      setAuthOpen(false);
      playAuthTransition(
        'login',
        desiredRole === 'artisan'
          ? lang === 'kn'
            ? 'ಕುಶಲಕರ್ಮಿ ಸ್ಟುಡಿಯೋ ತೆರೆಯುತ್ತಿದೆ...'
            : 'Opening Artisan Studio...'
          : lang === 'kn'
            ? 'ಸ್ವಾಗತ!'
            : 'Signed in with Google!',
      );
      const pendingTarget = postAuthTargetRef.current;
      postAuthTargetRef.current = null;
      if (pendingTarget === 'workspace' && desiredRole !== 'customer') {
        setWorkspaceTab('dashboard');
        setView('workspace');
      } else {
        setView('welcome');
      }
      showToast(lang === 'kn' ? 'ಸ್ವಾಗತ!' : 'Signed in with Google.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign-in was cancelled or failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoPersona = async (persona: 'artisan' | 'customer') => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/demo-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona }),
      });
      await applyDemoSession(
        res,
        persona === 'artisan' ? 'Signed in as Demo Artisan.' : 'Signed in as Demo Customer.',
      );
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Demo sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoLogin = async (email: string, password: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      await applyDemoSession(res, lang === 'kn' ? 'ಸ್ವಾಗತ!' : 'Signed in successfully.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Invalid email or password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoRegister = async (data: {
    email: string;
    password: string;
    displayName: string;
    role: Exclude<UserRole, 'admin'>;
    city: string;
  }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      await applyDemoSession(res, 'Demo account created & signed in.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Account creation failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminClaim = async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/admin-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName }),
      });
      await applyDemoSession(res, 'Local demo admin claimed & signed in.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Admin setup failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setProfileOpen(false);
    setMobileMenuOpen(false);
    playAuthTransition(
      'logout',
      lang === 'kn' ? 'ಸುರಕ್ಷಿತವಾಗಿ ಸೈನ್ ಔಟ್ ಆಗುತ್ತಿದೆ...' : 'Signing out safely...',
      760,
    );
    await new Promise((resolve) => window.setTimeout(resolve, 420));
    try {
      if (user?.authMode === 'demo' || demoTokenRef.current) {
        await demoFetch('/api/auth/logout', { method: 'POST' });
        setDemoSessionToken(null);
      } else {
        await signOutUser();
      }
    } catch (err) {
      console.warn('Sign out notice:', err);
    } finally {
      setUser(null);
      clearPrivateState();
      setWorkspaceTab('dashboard');
      setView('home');
      showToast(lang === 'kn' ? 'ಸೈನ್ ಔಟ್ ಆಗಿದೆ.' : 'Signed out smoothly.');
    }
  };

  const handleSaveProfile = async (data: { displayName: string; city: string; language: Language }) => {
    if (!user) return;
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/profile', {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      const body = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !body.user) throw new Error(body.error || 'Could not update profile.');
      setUser({ ...body.user, authMode: 'demo' });
      setLang(body.user.language || data.language);
      showToast('Profile updated.');
      return;
    }
    await updateDoc(doc(db, 'users', user.uid), {
      displayName: data.displayName,
      language: data.language,
      updatedAt: serverTimestamp(),
    });
    setUser((prev) => (prev ? { ...prev, displayName: data.displayName, city: data.city, language: data.language } : null));
    setLang(data.language);
    showToast('Profile updated.');
  };

  const handleSetLang = async (next: Language) => {
    setLang(next);
    if (!user) return;
    try {
      if (user.authMode === 'demo') {
        await demoFetch('/api/demo/profile', {
          method: 'PATCH',
          body: JSON.stringify({ language: next }),
        });
        setUser((prev) => (prev ? { ...prev, language: next } : null));
      } else {
        await updateDoc(doc(db, 'users', user.uid), { language: next, updatedAt: serverTimestamp() });
      }
    } catch (err) {
      console.warn('Language update notice:', err);
    }
  };

  const handleToggleLang = () => {
    void handleSetLang(lang === 'en' ? 'kn' : 'en');
  };

  const getCartQty = (productId: string) =>
    cart.find((i) => i.productId === productId)?.quantity ?? 0;

  const addToBag = (product: Product) => {
    const available = Math.max(0, product.stock - product.reservedStock);
    if (available <= 0) {
      showToast(lang === 'kn' ? 'ಈ ಉತ್ಪನ್ನ ಸದ್ಯಕ್ಕೆ ದಾಸ್ತಾನಿಲ್ಲ.' : 'Currently out of stock.');
      return;
    }
    const existingQty = cart.find((i) => i.productId === product.id)?.quantity ?? 0;
    if (existingQty >= available) {
      showToast(
        lang === 'kn'
          ? `ದಾಸ್ತಾನಿನಲ್ಲಿ ಕೇವಲ ${available} ಮಾತ್ರ ಲಭ್ಯವಿವೆ.`
          : `Only ${available} available in stock.`,
      );
      return;
    }
    const artisan = artisans.find((a) => a.id === product.artisanId);
    setCart((prev) => {
      const found = prev.find((i) => i.productId === product.id);
      if (found) {
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          artisanId: product.artisanId,
          artisanName: artisan?.name || 'Channapatna Workshop',
          unitPrice: round2(product.sellingPrice),
          quantity: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(t('addedToBag'));
  };

  const handleUpdateCartQty = (product: Product, delta: number) => {
    if (delta === 0) return;
    const available = Math.max(0, product.stock - product.reservedStock);
    const existingQty = getCartQty(product.id);
    if (delta > 0 && existingQty === 0) {
      addToBag(product);
      return;
    }
    if (delta > 0 && existingQty + delta > available) {
      showToast(
        lang === 'kn'
          ? `ದಾಸ್ತಾನಿನಲ್ಲಿ ಕೇವಲ ${available} ಮಾತ್ರ ಲಭ್ಯವಿವೆ.`
          : `Only ${available} available in stock.`,
      );
      return;
    }
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === product.id ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const handleClearBag = () => {
    setCart([]);
    showToast(lang === 'kn' ? 'ಬ್ಯಾಗ್ ಖಾಲಿ ಮಾಡಲಾಗಿದೆ.' : 'Bag cleared.');
  };

  const handleOpenPortal = (role: 'artisan' | 'customer' | 'admin') => {
    if (role === 'customer') {
      setView('marketplace');
      return;
    }
    if (role === 'admin') {
      if (user?.role === 'admin') {
        setView('admin');
      } else {
        postAuthTargetRef.current = 'admin';
        openAuthModal();
      }
      return;
    }
    if (user && user.role !== 'customer') {
      setWorkspaceTab('dashboard');
      setView('workspace');
    } else {
      postAuthTargetRef.current = 'workspace';
      openAuthModal();
    }
  };

  const handleApplyFairPriceToProduct = (fairPrice: number) => {
    const rounded = round2(fairPrice);
    setSuggestedFairPrice(rounded);
    setWorkspaceTab('products');
    if (user && user.role !== 'customer') {
      setView('workspace');
      showToast(
        lang === 'kn'
          ? `ನ್ಯಾಯಯುತ ಬೆಲೆ ${formatINR(rounded)} ಉತ್ಪನ್ನ ಫಾರ್ಮ್‌ಗೆ ಅನ್ವಯಿಸಲಾಗಿದೆ.`
          : `Fair price ${formatINR(rounded)} applied to listing form.`,
      );
    } else if (user) {
      showToast(
        lang === 'kn'
          ? `ಕುಶಲಕರ್ಮಿ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ${formatINR(rounded)} ಬಳಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.`
          : `Switch to an Artisan account to list at ${formatINR(rounded)}.`,
      );
      openAuthModal();
    } else {
      openAuthModal();
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      openAuthModal();
      return;
    }
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      if (!res.ok) {
        showToast('Could not update favourites.');
        return;
      }
      const data = (await res.json()) as { saved: boolean; wishlist: string[] };
      setWishlistIds(new Set(data.wishlist));
      showToast(data.saved ? 'Saved to favourites.' : 'Removed from favourites.');
      return;
    }
    const id = `${user.uid}_${productId}`;
    const ref = doc(db, 'wishlists', id);
    try {
      if (wishlistIds.has(productId)) {
        await deleteDoc(ref);
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
        showToast('Removed from favourites.');
      } else {
        await setDoc(ref, { ownerId: user.uid, productId, createdAt: serverTimestamp() });
        setWishlistIds((prev) => new Set(prev).add(productId));
        showToast('Saved to favourites.');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `wishlists/${id}`);
    }
  };

  const handleMoveToWishlist = (productId: string) => {
    if (!user) {
      setCartOpen(false);
      openAuthModal();
      return;
    }
    if (!wishlistIds.has(productId)) {
      void handleToggleWishlist(productId);
    } else {
      showToast('Already saved in favourites.');
    }
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSaveArtisan = async (data: {
    name: string;
    workshopName: string;
    location: string;
    specialisation: string;
    yearsExperience: number;
    bio: string;
    skills: string[];
    photoUrl?: string;
  }) => {
    if (!user) return;
    const id = myArtisan?.id || `art-${user.uid.slice(0, 12)}`;
    const safePhoto = data.photoUrl || myArtisan?.photoUrl || IMAGES.masterPortrait;
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/artisan', {
        method: 'PUT',
        body: JSON.stringify({ ...data, photoUrl: safePhoto }),
      });
      const body = (await res.json()) as { artisan?: ArtisanProfile; error?: string };
      if (!res.ok || !body.artisan) throw new Error(body.error || 'Could not save artisan profile.');
      const saved = body.artisan;
      setLiveArtisans((prev) =>
        prev.some((a) => a.id === saved.id) ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev],
      );
      showToast('Storefront profile saved.');
      return;
    }
    const ref = doc(db, 'artisans', id);
    try {
      if (myArtisan) {
        const updatePayload = { ...data, photoUrl: safePhoto, updatedAt: serverTimestamp() };
        await updateDoc(ref, updatePayload);
        setLiveArtisans((prev) => prev.map((a) => (a.id === id ? { ...a, ...data, photoUrl: safePhoto } : a)));
      } else {
        const record: ArtisanProfile = {
          id,
          ownerId: user.uid,
          ...data,
          photoUrl: safePhoto,
          verificationStatus: 'not_submitted',
          isDemoData: false,
        };
        await setDoc(ref, { ...record, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        setLiveArtisans((prev) => [record, ...prev]);
      }
      showToast('Storefront profile saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `artisans/${id}`);
    }
  };

  const handleCreateProduct = async (data: {
    name: string;
    category: string;
    material: string;
    dimensions: string;
    description: string;
    imageUrl: string;
    sellingPrice: number;
    stock: number;
    isPublished: boolean;
  }) => {
    if (!user) {
      throw new Error(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಮೊದಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.' : 'Please sign in first.');
    }
    if (!myArtisan) {
      throw new Error(
        lang === 'kn'
          ? 'ಗೊಂಬೆಯನ್ನು ಪ್ರಕಟಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ಕಾರ್ಯಾಗಾರದ ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ.'
          : 'Please save your workshop profile first before publishing a toy.',
      );
    }
    const productId = makeId('prod');
    const passportId = `GS-CP-${Date.now().toString().slice(-6)}`;
    const product: Product = {
      id: productId,
      artisanId: myArtisan.id,
      ownerId: user.uid,
      ...data,
      reservedStock: 0,
      passportId,
      verificationStatus: myArtisan.verificationStatus === 'verified' ? 'submitted' : 'not_submitted',
      isDemoData: false,
    };
    const passport: CraftPassport = {
      passportId,
      ownerId: user.uid,
      productId,
      artisanId: myArtisan.id,
      productName: data.name,
      artisanName: myArtisan.name,
      workshopName: myArtisan.workshopName,
      origin: myArtisan.location,
      material: data.material,
      dimensions: data.dimensions,
      craftTechnique: myArtisan.specialisation,
      verificationTier: 'artisan_claim',
      verificationNote: t('giDisclaimer'),
      isDemoData: false,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/products', {
        method: 'POST',
        body: JSON.stringify({ product, passport }),
      });
      const body = (await res.json()) as { product?: Product; passport?: CraftPassport; error?: string };
      if (!res.ok || !body.product || !body.passport) throw new Error(body.error || 'Could not publish listing.');
      setMyProducts((prev) => [body.product!, ...prev]);
      setLiveProducts((prev) => [body.product!, ...prev]);
      setLivePassports((prev) => [body.passport!, ...prev]);
      showToast('Product published & saved.');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'products', productId), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'craftPassports', passportId), {
        ...passport,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setMyProducts((prev) => [product, ...prev]);
      setLiveProducts((prev) => [product, ...prev]);
      setLivePassports((prev) => [passport, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
    }
  };

  const handleTogglePublish = async (product: Product) => {
    if (!user) return;
    const updated = { ...product, isPublished: !product.isPublished };
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: updated.isPublished }),
      });
      if (!res.ok) {
        showToast(lang === 'kn' ? 'ಈ ಮಾದರಿ ಉತ್ಪನ್ನವನ್ನು ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.' : 'This reference listing cannot be changed.');
        return;
      }
      setMyProducts((prev) =>
        prev.some((p) => p.id === product.id)
          ? prev.map((p) => (p.id === product.id ? updated : p))
          : [updated, ...prev],
      );
      setLiveProducts((prev) =>
        updated.isPublished
          ? [updated, ...prev.filter((p) => p.id !== product.id)]
          : prev.filter((p) => p.id !== product.id),
      );
      showToast(updated.isPublished ? (lang === 'kn' ? 'ಗೊಂಬೆ ಈಗ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಕಾಣುತ್ತದೆ.' : 'Toy is now Live in Marketplace.') : lang === 'kn' ? 'ಗೊಂಬೆಯನ್ನು ಮಾರುಕಟ್ಟೆಯಿಂದ ಮರೆಮಾಡಲಾಗಿದೆ.' : 'Toy hidden from Marketplace (still visible here).');
      return;
    }
    try {
      await updateDoc(doc(db, 'products', product.id), {
        isPublished: !product.isPublished,
        updatedAt: serverTimestamp(),
      });
      setMyProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      setLiveProducts((prev) =>
        updated.isPublished
          ? [updated, ...prev.filter((p) => p.id !== product.id)]
          : prev.filter((p) => p.id !== product.id),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number, reason: string) => {
    if (!user) return;
    const nextStock = Math.max(0, product.stock + delta);
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: nextStock }),
      });
      if (!res.ok) return;
      setMyProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
      setLiveProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'products', product.id), { stock: nextStock, updatedAt: serverTimestamp() });
      batch.set(doc(db, 'inventoryMovements', makeId('mov')), {
        ownerId: user.uid,
        productId: product.id,
        delta,
        reason,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setMyProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
      setLiveProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!user) return;
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      setMyProducts((prev) => prev.filter((p) => p.id !== product.id));
      setLiveProducts((prev) => prev.filter((p) => p.id !== product.id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'products', product.id));
      setMyProducts((prev) => prev.filter((p) => p.id !== product.id));
      setLiveProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const handleLogWorkshopBatch = async (data: {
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
  }) => {
    if (!user) return;
    const calc = calculateFairPricing(data);
    const id = makeId('wr');
    const record: WorkshopRecord = {
      id,
      ownerId: user.uid,
      ...data,
      totalCost: calc.totalProductionCost,
      unitCost: calc.unitCost,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/workshop', {
        method: 'POST',
        body: JSON.stringify(record),
      });
      const body = (await res.json()) as { record?: WorkshopRecord };
      setWorkshopRecords((prev) => [body.record ?? record, ...prev]);
      showToast('Batch log saved.');
      return;
    }
    try {
      await setDoc(doc(db, 'workshopRecords', id), {
        ownerId: user.uid,
        batchName: data.batchName,
        quantity: data.quantity,
        woodCost: data.woodCost,
        lacquerCost: data.lacquerCost,
        labourHours: data.labourHours,
        labourRate: data.labourRate,
        finishingCost: data.finishingCost,
        packagingCost: data.packagingCost,
        transportCost: data.transportCost,
        overheadCost: data.overheadCost,
        wastagePct: data.wastagePct,
        totalCost: calc.totalProductionCost,
        unitCost: calc.unitCost,
        notes: data.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setWorkshopRecords((prev) => [record, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workshopRecords/${id}`);
    }
  };

  const handleSaveScenario = async (title: string, inputs: PricingInputs) => {
    if (!user) return;
    const calc = calculateFairPricing(inputs);
    const id = makeId('scn');
    const row: PricingScenario = {
      id,
      ownerId: user.uid,
      title,
      woodCost: inputs.woodCost,
      lacquerCost: inputs.lacquerCost,
      labourHours: inputs.labourHours,
      labourRate: inputs.labourRate,
      finishingCost: inputs.finishingCost,
      packagingCost: inputs.packagingCost,
      transportCost: inputs.transportCost,
      overheadCost: inputs.overheadCost,
      wastagePct: inputs.wastagePct,
      quantity: Math.max(1, Math.round(inputs.quantity)),
      desiredMarkupPct: inputs.desiredMarkupPct ?? 65,
      sellingPrice: calc.recommendedRetailPrice,
      unitCost: calc.unitCost,
      grossMarginPct: calc.retailGrossMarginPct,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/scenarios', {
        method: 'POST',
        body: JSON.stringify(row),
      });
      const data = (await res.json()) as { scenario?: PricingScenario };
      setScenarios((prev) => [data.scenario ?? row, ...prev]);
      showToast('Scenario saved.');
      return;
    }
    try {
      await setDoc(doc(db, 'pricingScenarios', id), { ...row, createdAt: serverTimestamp() });
      setScenarios((prev) => [row, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `pricingScenarios/${id}`);
    }
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    if (user?.authMode === 'demo') {
      await demoFetch(`/api/demo/scenarios/${encodeURIComponent(scenarioId)}`, { method: 'DELETE' });
      setScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'pricingScenarios', scenarioId));
      setScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `pricingScenarios/${scenarioId}`);
    }
  };

  const handleAddObservation = async (obs: Omit<MarketObservation, 'id' | 'submittedBy' | 'provenance'>) => {
    if (!user) return;
    const id = makeId('obs');
    const record: MarketObservation = {
      id,
      ...obs,
      provenance: 'manual',
      submittedBy: user.uid,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/observations', {
        method: 'POST',
        body: JSON.stringify(record),
      });
      const body = (await res.json()) as { observation?: MarketObservation };
      setLiveObservations((prev) => [body.observation ?? { ...record, provenance: 'demo' }, ...prev]);
      showToast('Observation saved.');
      return;
    }
    try {
      await setDoc(doc(db, 'marketObservations', id), {
        productName: obs.productName,
        category: obs.category,
        material: obs.material,
        dimensions: obs.dimensions || '',
        observedPrice: obs.observedPrice,
        priceType: obs.priceType,
        location: obs.location,
        observationDate: obs.observationDate,
        source: obs.source,
        provenance: 'manual',
        submittedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setLiveObservations((prev) => [record, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `marketObservations/${id}`);
    }
  };

  const handleSubmitCertification = async (docData: {
    docType: string;
    title: string;
    issuer: string;
    referenceCode: string;
    expiryDate: string;
    notes: string;
  }) => {
    if (!user || !myArtisan) return;
    const id = makeId('cert');
    const cert: CertificationRecord = {
      id,
      ownerId: user.uid,
      artisanId: myArtisan.id,
      ...docData,
      claimTier: 'submitted',
      status: 'submitted',
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/certifications', {
        method: 'POST',
        body: JSON.stringify(cert),
      });
      const body = (await res.json()) as { certification?: CertificationRecord };
      setCertifications((prev) => [body.certification ?? cert, ...prev]);
      showToast('Document saved.');
      return;
    }
    try {
      await setDoc(doc(db, 'certifications', id), {
        ownerId: user.uid,
        artisanId: myArtisan.id,
        docType: docData.docType,
        title: docData.title,
        issuer: docData.issuer,
        referenceCode: docData.referenceCode,
        expiryDate: docData.expiryDate,
        notes: docData.notes,
        claimTier: 'submitted',
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCertifications((prev) => [cert, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `certifications/${id}`);
    }
  };

  const handlePlaceOrder = async (payload: {
    buyerName: string;
    shippingCity: string;
    shippingAddress: string;
    paymentMethodLabel: string;
    promoCode: string;
    discountAmount: number;
    shippingFee: number;
  }): Promise<string> => {
    if (!user) throw new Error('Sign in required.');
    const subtotal = round2(cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
    const discountAmount = round2(payload.discountAmount);
    const shippingFee = round2(payload.shippingFee);
    const totalAmount = round2(Math.max(1, subtotal - discountAmount + shippingFee));
    const ownerIds = Array.from(
      new Set(
        cart.map((item) => {
          const p = products.find((prod) => prod.id === item.productId);
          return p?.ownerId || 'demo-owner';
        }),
      ),
    ).slice(0, 10);

    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/orders', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: payload.buyerName,
          shippingCity: payload.shippingCity,
          shippingAddress: payload.shippingAddress,
          paymentMethodLabel: payload.paymentMethodLabel,
          promoCode: payload.promoCode,
          artisanOwnerIds: ownerIds,
          items: cart,
        }),
      });
      const body = (await res.json()) as {
        order?: Order;
        stockDeltas?: Record<string, number>;
        updatedProducts?: Product[];
        error?: string;
      };
      if (!res.ok || !body.order) throw new Error(body.error || 'Could not place demo order.');
      setOrders((prev) => [body.order!, ...prev]);
      if (body.stockDeltas) {
        setStockDeltas(body.stockDeltas);
      }
      if (body.updatedProducts && body.updatedProducts.length > 0) {
        const updatedMap = new Map(body.updatedProducts.map((p) => [p.id, p]));
        setLiveProducts((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
        setMyProducts((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
      }
      setCart([]);
      showToast('Simulated order placed & stock updated.');
      return body.order.id;
    }

    const orderId = makeId('ord');
    const order: Order = {
      id: orderId,
      buyerId: user.uid,
      buyerName: payload.buyerName,
      shippingCity: payload.shippingCity,
      shippingAddress: payload.shippingAddress,
      paymentMethodLabel: payload.paymentMethodLabel,
      promoCode: payload.promoCode,
      discountAmount: payload.discountAmount,
      shippingFee: payload.shippingFee,
      artisanOwnerIds: ownerIds,
      items: cart,
      totalAmount,
      status: 'placed',
      isSimulated: true,
    };
    try {
      // Strictly match Firestore rules allowlist for /orders/{orderId}
      await setDoc(doc(db, 'orders', orderId), {
        buyerId: user.uid,
        buyerName: payload.buyerName,
        shippingCity: payload.shippingCity,
        shippingAddress: payload.shippingAddress,
        artisanOwnerIds: ownerIds,
        items: cart,
        totalAmount,
        status: 'placed',
        isSimulated: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => [order, ...prev]);
      // Immediately reflect reduced quantity locally & update Firestore for artisan-owned items
      setStockDeltas((prev) => {
        const next = { ...prev };
        for (const item of cart) {
          if (DEMO_PRODUCTS.some((p) => p.id === item.productId)) {
            next[item.productId] = (next[item.productId] ?? 0) + item.quantity;
          }
        }
        return next;
      });
      for (const item of cart) {
        const ownedProd = liveProducts.find((p) => p.id === item.productId && p.ownerId === user.uid);
        if (ownedProd) {
          const nextStock = Math.max(0, ownedProd.stock - item.quantity);
          void updateDoc(doc(db, 'products', ownedProd.id), {
            stock: nextStock,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setLiveProducts((prev) => prev.map((p) => (p.id === ownedProd.id ? { ...p, stock: nextStock } : p)));
          setMyProducts((prev) => prev.map((p) => (p.id === ownedProd.id ? { ...p, stock: nextStock } : p)));
        }
      }
      setCart([]);
      showToast('Simulated order saved & stock updated.');
      return orderId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (user?.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) return;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', orderId), { status, updatedAt: serverTimestamp() });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleSubmitReview = async (productId: string, artisanId: string, rating: number, comment: string) => {
    if (!user) return;
    const id = makeId('rev');
    const row: Review = {
      id,
      productId,
      artisanId,
      authorId: user.uid,
      authorName: user.displayName,
      rating,
      comment,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/reviews', {
        method: 'POST',
        body: JSON.stringify(row),
      });
      const body = (await res.json()) as { review?: Review };
      setReviews((prev) => [body.review ?? row, ...prev]);
      showToast('Review saved.');
      return;
    }
    try {
      await setDoc(doc(db, 'reviews', id), {
        productId,
        artisanId,
        authorId: user.uid,
        authorName: user.displayName,
        rating,
        comment,
        createdAt: serverTimestamp(),
      });
      setReviews((prev) => [row, ...prev]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
    }
  };

  const handleReviewCertification = async (certId: string, artisanId: string, status: VerificationStatus) => {
    if (!user || user.role !== 'admin') return;
    const claimTier = status === 'verified' ? 'platform_verified' : 'submitted';
    const logId = makeId('log');
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/certifications/${encodeURIComponent(certId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, artisanId }),
      });
      const body = (await res.json()) as { auditLog?: AuditLog; error?: string };
      if (!res.ok) {
        showToast(body.error || 'Unable to update certification.');
        playFlagChime();
        return;
      }
      setCertifications((prev) => prev.map((c) => (c.id === certId ? { ...c, status, claimTier } : c)));
      setLiveArtisans((prev) =>
        prev.map((a) => (a.id === artisanId ? { ...a, verificationStatus: status } : a)),
      );
      setLiveProducts((prev) =>
        prev.map((p) => (p.artisanId === artisanId ? { ...p, verificationStatus: status } : p)),
      );
      setMyProducts((prev) =>
        prev.map((p) => (p.artisanId === artisanId ? { ...p, verificationStatus: status } : p)),
      );
      setLivePassports((prev) =>
        prev.map((pp) =>
          pp.artisanId === artisanId ? { ...pp, verificationTier: claimTier } : pp,
        ),
      );
      if (body.auditLog) setAuditLogs((prev) => [body.auditLog!, ...prev]);
      if (status === 'verified') playVerifyChime();
      else if (status === 'rejected') playFlagChime();
      showToast(`Certification marked ${status}.`);
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'certifications', certId), { status, claimTier, updatedAt: serverTimestamp() });
      if (liveArtisans.some((a) => a.id === artisanId)) {
        batch.update(doc(db, 'artisans', artisanId), { verificationStatus: status, updatedAt: serverTimestamp() });
      }
      batch.set(doc(db, 'auditLogs', logId), {
        actorId: user.uid,
        action: `CERT_${status.toUpperCase()}`,
        targetType: 'certification',
        targetId: certId,
        summary: `Updated certification ${certId} to ${status}`,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setCertifications((prev) => prev.map((c) => (c.id === certId ? { ...c, status, claimTier } : c)));
      setAuditLogs((prev) => [
        { id: logId, actorId: user.uid, action: `CERT_${status.toUpperCase()}`, targetType: 'certification', targetId: certId, summary: `Updated certification ${certId} to ${status}` },
        ...prev,
      ]);
      showToast(`Certification marked ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `certifications/${certId}`);
    }
  };

  const handleVerifyObservation = async (obsId: string) => {
    if (!user || user.role !== 'admin') return;
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/observations/${encodeURIComponent(obsId)}/verify`, {
        method: 'PATCH',
      });
      if (!res.ok) return;
      setLiveObservations((prev) => prev.map((o) => (o.id === obsId ? { ...o, provenance: 'verified' } : o)));
      showToast('Observation marked Verified.');
      return;
    }
    try {
      await updateDoc(doc(db, 'marketObservations', obsId), { provenance: 'verified' });
      setLiveObservations((prev) => prev.map((o) => (o.id === obsId ? { ...o, provenance: 'verified' } : o)));
      showToast('Observation marked Verified.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `marketObservations/${obsId}`);
    }
  };

  const handleReplyReview = async (reviewId: string, reply: string) => {
    if (!user) return;
    const replyAuthor = user.role === 'admin' ? 'GombeSatya Cooperative Admin' : myArtisan?.workshopName || user.displayName;
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({ reply }),
      });
      const body = (await res.json()) as { review?: Review; error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not post reply.');
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                artisanReply: body.review?.artisanReply ?? reply,
                artisanReplyAuthor: body.review?.artisanReplyAuthor ?? replyAuthor,
                artisanRepliedAt: new Date().toISOString(),
              }
            : r,
        ),
      );
      showToast(lang === 'kn' ? 'ಉತ್ತರ ಉಳಿಸಲಾಗಿದೆ.' : 'Workshop reply posted.');
      return;
    }
    try {
      await updateDoc(doc(db, 'reviews', reviewId), {
        artisanReply: reply,
        artisanReplyAuthor: replyAuthor,
        artisanRepliedAt: serverTimestamp(),
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, artisanReply: reply, artisanReplyAuthor: replyAuthor, artisanRepliedAt: new Date().toISOString() }
            : r,
        ),
      );
      showToast(lang === 'kn' ? 'ಉತ್ತರ ಉಳಿಸಲಾಗಿದೆ.' : 'Workshop reply posted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
    }
  };

  const handleUpdatePrice = async (product: Product, newPrice: number) => {
    if (!user) return;
    const rounded = round2(Math.max(1, newPrice));
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sellingPrice: rounded }),
      });
      if (!res.ok) return;
      setMyProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, sellingPrice: rounded } : p)));
      setLiveProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, sellingPrice: rounded } : p)));
      showToast(`Price updated to ${formatINR(rounded)}.`);
      return;
    }
    try {
      await updateDoc(doc(db, 'products', product.id), { sellingPrice: rounded, updatedAt: serverTimestamp() });
      setMyProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, sellingPrice: rounded } : p)));
      setLiveProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, sellingPrice: rounded } : p)));
      showToast(`Price updated to ${formatINR(rounded)}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleAdminCreateProduct = async (data: {
    name: string;
    category: string;
    material: string;
    dimensions: string;
    description: string;
    imageUrl: string;
    sellingPrice: number;
    stock: number;
    isPublished: boolean;
  }) => {
    if (!user || user.role !== 'admin') return;
    const artisanId = myArtisan?.id || 'art-coop-admin';
    const artisanName = myArtisan?.name || 'Channapatna Cooperative Desk';
    const workshopName = myArtisan?.workshopName || 'GombeSatya Cooperative';
    const origin = myArtisan?.location || 'Channapatna, Karnataka';
    const craftTechnique = myArtisan?.specialisation || 'Aale Mara lathe turning & natural lacquer';
    const productId = makeId('prod');
    const passportId = `GS-CP-${Date.now().toString().slice(-6)}`;
    const product: Product = {
      id: productId,
      artisanId,
      ownerId: user.uid,
      ...data,
      reservedStock: 0,
      passportId,
      verificationStatus: 'verified',
      isDemoData: false,
    };
    const passport: CraftPassport = {
      passportId,
      ownerId: user.uid,
      productId,
      artisanId,
      productName: data.name,
      artisanName,
      workshopName,
      origin,
      material: data.material,
      dimensions: data.dimensions,
      craftTechnique,
      verificationTier: 'platform_verified',
      verificationNote: t('giDisclaimer'),
      isDemoData: false,
    };
    if (user.authMode === 'demo') {
      const res = await demoFetch('/api/demo/products', {
        method: 'POST',
        body: JSON.stringify({ product, passport }),
      });
      const body = (await res.json()) as { product?: Product; passport?: CraftPassport; error?: string };
      if (!res.ok || !body.product || !body.passport) throw new Error(body.error || 'Could not add toy.');
      setMyProducts((prev) => [body.product!, ...prev]);
      setLiveProducts((prev) => [body.product!, ...prev]);
      setLivePassports((prev) => [body.passport!, ...prev]);
      showToast('Cooperative toy added & published.');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'products', productId), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'craftPassports', passportId), {
        ...passport,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setMyProducts((prev) => [product, ...prev]);
      setLiveProducts((prev) => [product, ...prev]);
      setLivePassports((prev) => [passport, ...prev]);
      showToast('Cooperative toy saved to Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
    }
  };

  const handleToggleInquiryStatus = async (inquiryId: string, nextStatus: 'new' | 'resolved') => {
    if (!user || user.role !== 'admin') return;
    if (user.authMode === 'demo') {
      const res = await demoFetch(`/api/demo/contact/${encodeURIComponent(inquiryId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) return;
    }
    setInquiries((prev) => prev.map((inq) => (inq.id === inquiryId ? { ...inq, status: nextStatus } : inq)));
    showToast(nextStatus === 'resolved' ? 'Inquiry marked resolved.' : 'Inquiry reopened.');
  };

  const handleSeedFirestore = async (): Promise<string> => {
    if (!user || user.authMode !== 'google') {
      return 'Sign in with Google as an Admin to seed starter records into Firestore.';
    }
    try {
      const batch = writeBatch(db);
      const seededArtisans = DEMO_ARTISANS.slice(0, 2);
      const seededProducts = DEMO_PRODUCTS.slice(0, 4);
      const seededPassports = DEMO_PASSPORTS.slice(0, 4);
      const seededObs = DEMO_MARKET_OBSERVATIONS.slice(0, 2);

      for (const art of seededArtisans) {
        batch.set(doc(db, 'artisans', art.id), {
          id: art.id,
          ownerId: user.uid,
          name: art.name,
          ...(art.nameKn ? { nameKn: art.nameKn } : {}),
          workshopName: art.workshopName,
          ...(art.workshopNameKn ? { workshopNameKn: art.workshopNameKn } : {}),
          location: art.location,
          specialisation: art.specialisation,
          yearsExperience: art.yearsExperience,
          bio: art.bio,
          ...(art.bioKn ? { bioKn: art.bioKn } : {}),
          photoUrl: art.photoUrl,
          skills: art.skills,
          verificationStatus: 'submitted',
          ...(art.giClaimNote ? { giClaimNote: art.giClaimNote } : {}),
          isDemoData: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const prod of seededProducts) {
        batch.set(doc(db, 'products', prod.id), {
          id: prod.id,
          artisanId: prod.artisanId,
          ownerId: user.uid,
          name: prod.name,
          ...(prod.nameKn ? { nameKn: prod.nameKn } : {}),
          category: prod.category,
          material: prod.material,
          dimensions: prod.dimensions,
          description: prod.description,
          ...(prod.descriptionKn ? { descriptionKn: prod.descriptionKn } : {}),
          imageUrl: prod.imageUrl,
          sellingPrice: prod.sellingPrice,
          stock: prod.stock,
          reservedStock: prod.reservedStock,
          isPublished: true,
          passportId: prod.passportId,
          verificationStatus: 'submitted',
          isDemoData: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const pass of seededPassports) {
        batch.set(doc(db, 'craftPassports', pass.passportId), {
          passportId: pass.passportId,
          ownerId: user.uid,
          productId: pass.productId,
          artisanId: pass.artisanId,
          productName: pass.productName,
          artisanName: pass.artisanName,
          workshopName: pass.workshopName,
          origin: pass.origin,
          material: pass.material,
          dimensions: pass.dimensions,
          craftTechnique: pass.craftTechnique,
          verificationTier: 'submitted',
          verificationNote: pass.verificationNote,
          isDemoData: true,
          createdAt: serverTimestamp(),
        });
      }

      for (const obs of seededObs) {
        batch.set(doc(db, 'marketObservations', obs.id), {
          productName: obs.productName,
          category: obs.category,
          material: obs.material,
          dimensions: obs.dimensions || '',
          observedPrice: obs.observedPrice,
          priceType: obs.priceType,
          location: obs.location,
          observationDate: obs.observationDate,
          source: obs.source,
          provenance: 'demo',
          submittedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast('Starter records seeded to Firestore!');
      return 'Seeded 2 artisans, 4 toys, 4 Craft Passports, and 2 market benchmarks into Firestore.';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to seed Firestore.';
      return `Seed error: ${message}`;
    }
  };

  const selectedProduct = products.find((p) => p.id === selectedProductId) ?? products[0];
  const selectedArtisan = artisans.find((a) => a.id === selectedArtisanId) ?? artisans[0];
  const selectedPassport = passports.find((p) => p.passportId === selectedPassportId) ?? passports[0];
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF4E8] text-[#1E1711] overflow-x-clip">
      {view === 'home' && <ScrollProgressBar />}
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FFFDF8]/95 backdrop-blur-md border-b border-[#E2D4BA] no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-primary-nav"
              aria-label={mobileMenuOpen ? (lang === 'kn' ? 'ಮೆನು ಮುಚ್ಚಿ' : 'Close menu') : (lang === 'kn' ? 'ಮೆನು ತೆರೆಯಿರಿ' : 'Open menu')}
              className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#E2D4BA] bg-[#FFFDF8] text-[#1E1711] hover:bg-[#F0E6D2] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22] shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setView('home');
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2.5 text-left min-w-0 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22] group"
            >
              <GombeBrandMark className="w-7 h-7 sm:w-9 sm:h-9 shrink-0" />
              <span className="font-display text-[15px] sm:text-lg font-bold tracking-tight text-[#1E1711] whitespace-nowrap truncate max-w-[116px] sm:max-w-none">
                {t('brand')}
              </span>
            </button>
          </div>

          <nav aria-label={lang === 'kn' ? 'ಪ್ರಮುಖ ನ್ಯಾವಿಗೇಷನ್' : 'Primary Navigation'} className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#5D5044]">
            <button
              type="button"
              onClick={() => setView(user ? 'welcome' : 'home')}
              className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                (user ? view === 'welcome' : view === 'home')
                  ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                  : 'border-b-2 border-transparent'
              }`}
            >
              {lang === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}
            </button>
            {user?.role !== 'customer' && (
              <button
                type="button"
                onClick={() => setView('pricing')}
                className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'pricing'
                    ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                    : 'border-b-2 border-transparent'
                }`}
              >
                {lang === 'kn' ? 'ಬೆಲೆ ಲೆಕ್ಕ' : 'Price Toy'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('marketplace')}
              className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'marketplace' || view === 'product'
                  ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                  : 'border-b-2 border-transparent'
              }`}
            >
              {t('navMarketplace')}
            </button>
            <button
              type="button"
              onClick={() => setView('artisans')}
              className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'artisans' || view === 'storefront'
                  ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                  : 'border-b-2 border-transparent'
              }`}
            >
              {t('navArtisans')}
            </button>
            <button
              type="button"
              onClick={() => setView('knowledge')}
              className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'knowledge'
                  ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                  : 'border-b-2 border-transparent'
              }`}
            >
              {lang === 'kn' ? 'ಮಾರ್ಗದರ್ಶಿ' : 'Guides'}
            </button>
            <button
              type="button"
              onClick={() => setView('contact')}
              className={`py-1 hover:text-[#1E1711] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'contact'
                  ? 'text-[#B33B22] font-semibold border-b-2 border-[#B33B22]'
                  : 'border-b-2 border-transparent'
              }`}
            >
              {lang === 'kn' ? 'ಸಂಪರ್ಕ' : 'Contact'}
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLang}
              aria-label={lang === 'en' ? 'Switch language to Kannada' : 'ಭಾಷೆಯನ್ನು ಇಂಗ್ಲಿಷ್‌ಗೆ ಬದಲಿಸಿ'}
              className="text-[11px] sm:text-xs font-semibold text-[#1E1711] bg-[#F0E6D2]/80 hover:bg-[#F0E6D2] border border-[#E2D4BA] whitespace-nowrap shrink-0 cursor-pointer px-2 sm:px-2.5 py-1.5 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
            >
              <span className="sm:hidden">{lang === 'en' ? 'ಕ' : 'EN'}</span>
              <span className="hidden sm:inline">{t('langSwitch')}</span>
            </button>
            <button
              type="button"
              onClick={() => setA11yOpen(true)}
              aria-label={t('accessibility')}
              title={t('accessibility')}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 text-[#1E1711] bg-[#FFFDF8] border border-[#E2D4BA] hover:bg-[#F0E6D2] rounded-full transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
            >
              <Accessibility className="w-[17px] h-[17px]" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`${t('navCart')} (${cartCount})`}
              title={t('navCart')}
              className="relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 text-[#1E1711] bg-[#FFFDF8] border border-[#E2D4BA] hover:bg-[#F0E6D2] rounded-full transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
            >
              <ShoppingBag className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={1.9} />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#B33B22] text-white text-[9px] sm:text-[10px] font-mono tabular-nums font-bold flex items-center justify-center leading-none shadow-sm ring-2 ring-[#FFFDF8]">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>
            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setView(user.role === 'admin' ? 'admin' : 'workspace');
                  }}
                  className="lacquer-sheen px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold leading-normal rounded-full bg-[#B33B22] text-white hover:bg-[#96301B] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
                >
                  <span className="sm:hidden">
                    {user.role === 'customer'
                      ? lang === 'kn' ? 'ಖಾತೆ' : 'Account'
                      : user.role === 'admin'
                        ? lang === 'kn' ? 'ಆಡಳಿತ' : 'Admin'
                        : lang === 'kn' ? 'ಸ್ಟುಡಿಯೋ' : 'Studio'}
                  </span>
                  <span className="hidden sm:inline">
                    {user.role === 'customer'
                      ? t('navMyAccount')
                      : user.role === 'admin'
                        ? t('navAdminConsole')
                        : t('navStudio')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  aria-label={lang === 'kn' ? 'ಪ್ರೊಫೈಲ್ ತೆರೆಯಿರಿ' : 'Open profile'}
                  title={user.displayName}
                  className="hidden sm:flex w-9 h-9 rounded-full bg-[#1E1711] text-[#FAF4E8] text-xs font-semibold items-center justify-center hover:bg-[#3A3028] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
                >
                  {(() => {
                    const cleaned = user.displayName
                      .replace(/\(.*?\)/g, ' ')
                      .trim()
                      .split(/\s+/)
                      .map((part) => part.replace(/^[^A-Za-z0-9\u0C80-\u0CFF]+/, ''))
                      .filter(Boolean);
                    if (cleaned.length >= 2) {
                      return `${cleaned[0][0]}${cleaned[1][0]}`.toUpperCase();
                    }
                    const single = cleaned[0] || user.displayName.replace(/[^A-Za-z0-9\u0C80-\u0CFF]/g, '') || 'U';
                    return single.slice(0, 2).toUpperCase();
                  })()}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="lacquer-sheen px-3 sm:px-5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold bg-[#B33B22] text-white rounded-full hover:bg-[#96301B] transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B33B22]"
              >
                {t('navSignIn')}
              </button>
            )}
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-primary-nav"
            aria-label={lang === 'kn' ? 'ಮೊಬೈಲ್ ನ್ಯಾವಿಗೇಷನ್' : 'Mobile Navigation'}
            className="md:hidden border-t border-[#E2D4BA] bg-[#FFFDF8] px-4 py-3 flex flex-col gap-1 text-sm font-medium text-[#1E1711]"
          >
            <button
              type="button"
              onClick={() => {
                setView(user ? 'welcome' : 'home');
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-xl cursor-pointer ${(user ? view === 'welcome' : view === 'home') ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
            >
              {lang === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}
            </button>
            {user?.role !== 'customer' && (
              <button
                type="button"
                onClick={() => {
                  setView('pricing');
                  setMobileMenuOpen(false);
                }}
                className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'pricing' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
              >
                {t('workspacePricing')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setView('marketplace');
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'marketplace' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
            >
              {t('navMarketplace')}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('artisans');
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'artisans' || view === 'storefront' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
            >
              {t('navArtisans')}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('knowledge');
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'knowledge' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
            >
              {t('navKnowledge')}
            </button>
            {user?.role === 'artisan' && (
              <button
                type="button"
                onClick={() => {
                  setView('schemes');
                  setMobileMenuOpen(false);
                }}
                className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'schemes' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
              >
                {t('navSchemes')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setView('contact');
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-xl cursor-pointer ${view === 'contact' ? 'bg-[#B33B22]/10 text-[#B33B22] font-semibold' : 'hover:bg-[#F0E6D2]'}`}
            >
              {lang === 'kn' ? 'ಸಂಪರ್ಕಿಸಿ' : 'Contact'}
            </button>
            <div className="pt-2 mt-1 border-t border-[#E2D4BA] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setA11yOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2D4BA] bg-[#FAF4E8] text-xs font-semibold text-[#1E1711] cursor-pointer"
              >
                <Accessibility className="w-3.5 h-3.5" />
                {t('accessibility')}
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setProfileOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2D4BA] bg-[#FAF4E8] text-xs font-semibold text-[#1E1711] cursor-pointer"
                >
                  {lang === 'kn' ? 'ಪ್ರೊಫೈಲ್ & ಸೈನ್ ಔಟ್' : 'Profile & Sign Out'}
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      <ArtisanStudioBar
        lang={lang}
        user={user}
        activeView={view}
        workspaceTab={workspaceTab}
        productCount={myProducts.length}
        orderCount={orders.length}
        onSelectWorkspaceTab={(tab) => {
          setWorkspaceTab(tab);
          setView('workspace');
        }}
        onNavigateView={(next) => setView(next)}
        onOpenTutorial={() => setTutorialOpen(true)}
      />

      {/* Main Content */}
      <main id="main-content" className="flex-1 focus:outline-none" tabIndex={-1}>
        <div key={view} className="view-enter">
        {view === 'welcome' && user && (
          <WelcomeView
            lang={lang}
            user={user}
            myArtisan={myArtisan}
            myProducts={myProducts}
            allProducts={products}
            artisans={artisans}
            orders={orders}
            wishlistIds={wishlistIds}
            certifications={certifications}
            cartCount={cartCount}
            workshopBatchCount={workshopRecords.length}
            getCartQty={getCartQty}
            onNavigate={(next) => setView(next)}
            onSelectProduct={(p) => {
              setSelectedProductId(p.id);
              setView('product');
            }}
            onAddToBag={addToBag}
            onUpdateCartQty={handleUpdateCartQty}
            onOpenTutorial={() => setTutorialOpen(true)}
          />
        )}

        {(view === 'home' || (view === 'welcome' && !user)) && (
          <HomeView
            lang={lang}
            isBuyer={user?.role === 'customer'}
            products={products}
            artisans={artisans}
            articles={KNOWLEDGE_ARTICLES}
            getCartQty={getCartQty}
            onNavigate={(next) =>
              setView(user?.role === 'customer' && next === 'pricing' ? 'marketplace' : next)
            }
            onOpenPortal={handleOpenPortal}
            onSelectProduct={(p) => {
              setSelectedProductId(p.id);
              setView('product');
            }}
            onSelectArtisan={(a) => {
              setSelectedArtisanId(a.id);
              setView('storefront');
            }}
            onAddToBag={addToBag}
            onUpdateCartQty={handleUpdateCartQty}
          />
        )}

        {view === 'marketplace' && (
          <MarketplaceView
            lang={lang}
            products={products}
            artisans={artisans}
            initialSearch={searchSeed}
            wishlistIds={wishlistIds}
            getCartQty={getCartQty}
            onSelectProduct={(p) => {
              setSelectedProductId(p.id);
              setView('product');
            }}
            onSelectArtisan={(a) => {
              setSelectedArtisanId(a.id);
              setView('storefront');
            }}
            onAddToBag={addToBag}
            onUpdateCartQty={handleUpdateCartQty}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'artisans' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
            <div className="border-b border-[#DFD5C5] pb-5">
              <h1 className="font-display text-3xl sm:text-4xl text-[#1B1612]">{t('featuredArtisansTitle')}</h1>
              <p className="text-sm text-[#5A4E42] mt-1">{t('featuredArtisansSub')}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {artisans.map((a) => (
                <article key={a.id} className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-hidden flex flex-col hover:border-[#B57612]/60 transition-colors">
                  <div className="aspect-[4/3] bg-[#EEE7D9] overflow-hidden">
                    <SafeImage src={a.photoUrl} alt={localizeText(lang, a.name, a.nameKn)} className="w-full h-full object-cover object-top" />
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-xs text-[#5A4E42]">
                      {STATUS_LABELS[a.verificationStatus]?.[lang] ?? a.verificationStatus} · {a.location}
                    </p>
                    <h2 className="font-display text-xl text-[#1B1612] mt-1">{localizeText(lang, a.name, a.nameKn)}</h2>
                    <p className="text-xs text-[#5A4E42] mt-0.5">{localizeText(lang, a.workshopName, a.workshopNameKn)}</p>
                    <p className="text-sm text-[#5A4E42] mt-3 leading-relaxed line-clamp-3">{localizeText(lang, a.bio, a.bioKn)}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedArtisanId(a.id);
                        setView('storefront');
                      }}
                      className="mt-auto pt-4 text-sm font-semibold text-[#134739] text-left hover:underline cursor-pointer"
                    >
                      {t('viewStorefront')} →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {view === 'storefront' && selectedArtisan && (
          <StorefrontView
            lang={lang}
            artisan={selectedArtisan}
            products={products.filter((p) => p.artisanId === selectedArtisan.id && p.isPublished)}
            getCartQty={getCartQty}
            onBack={() => setView('artisans')}
            onSelectProduct={(p) => {
              setSelectedProductId(p.id);
              setView('product');
            }}
            onAddToBag={addToBag}
            onUpdateCartQty={handleUpdateCartQty}
          />
        )}

        {view === 'product' && selectedProduct && (
          <ProductDetailView
            lang={lang}
            product={selectedProduct}
            artisan={artisans.find((a) => a.id === selectedProduct.artisanId)}
            reviews={reviews.filter((r) => r.productId === selectedProduct.id)}
            isWishlisted={wishlistIds.has(selectedProduct.id)}
            cartQty={getCartQty(selectedProduct.id)}
            user={user}
            onBack={() => setView('marketplace')}
            onAddToBag={addToBag}
            onUpdateCartQty={handleUpdateCartQty}
            onToggleWishlist={handleToggleWishlist}
            onOpenPassport={(pid) => {
              setSelectedPassportId(pid);
              setView('passport');
            }}
            onSelectArtisan={(a) => {
              setSelectedArtisanId(a.id);
              setView('storefront');
            }}
            onSubmitReview={handleSubmitReview}
            onReplyReview={handleReplyReview}
            onOpenAuth={openAuthModal}
          />
        )}

        {view === 'passport' && selectedPassport && (
          <CraftPassportView
            passport={selectedPassport}
            lang={lang}
            onBack={() => setView('marketplace')}
          />
        )}

        {view === 'knowledge' && <KnowledgeView lang={lang} articles={KNOWLEDGE_ARTICLES} />}
        {view === 'schemes' && <SchemesView lang={lang} schemes={ARTISAN_SCHEMES} />}
        {view === 'contact' && (
          <ContactView
            lang={lang}
            onInquirySent={(inq) => setInquiries((prev) => [inq, ...prev])}
          />
        )}

        {view === 'pricing' && user?.role !== 'customer' && (
          <PricingLabView
            lang={lang}
            user={user}
            scenarios={scenarios}
            observations={observations}
            inputs={pricingInputs}
            onChangeInputs={setPricingInputs}
            onSaveScenario={handleSaveScenario}
            onDeleteScenario={handleDeleteScenario}
            onApplyFairPriceToProduct={handleApplyFairPriceToProduct}
            onOpenAuth={openAuthModal}
          />
        )}

        {view === 'market' && (
          <MarketIntelligenceView
            lang={lang}
            user={user}
            observations={observations}
            onAddObservation={handleAddObservation}
            onOpenAuth={openAuthModal}
          />
        )}

        {view === 'certifications' && (
          <CertificationsHubView
            lang={lang}
            user={user}
            artisanId={myArtisan?.id || null}
            certifications={certifications}
            onSubmitCertification={handleSubmitCertification}
            onOpenAuth={openAuthModal}
          />
        )}

        {view === 'gombesaathi' && (
          <GombeSaathiView
            lang={lang}
            user={user}
            products={user ? (myProducts.length > 0 ? myProducts : products.slice(0, 4)) : products.slice(0, 4)}
            orders={orders}
            wishlistCount={wishlistIds.size}
            observations={observations}
            recentPricing={pricingInputs}
          />
        )}

        {view === 'admin' && user?.role === 'admin' && (
          <AdminConsoleView
            lang={lang}
            user={user}
            artisans={artisans}
            products={adminProducts}
            liveProductIds={liveProductIds}
            passports={passports}
            certifications={certifications}
            observations={observations}
            liveObservationIds={liveObservationIds}
            orders={orders}
            inquiries={inquiries}
            auditLogs={auditLogs}
            onReviewCertification={handleReviewCertification}
            onVerifyObservation={handleVerifyObservation}
            onOpenPassport={(pid) => {
              setSelectedPassportId(pid);
              setView('passport');
            }}
            onAdminCreateProduct={handleAdminCreateProduct}
            onAdjustStock={handleAdjustStock}
            onTogglePublish={handleTogglePublish}
            onUpdatePrice={handleUpdatePrice}
            onDeleteProduct={handleDeleteProduct}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onToggleInquiryStatus={handleToggleInquiryStatus}
            onSeedFirestore={handleSeedFirestore}
          />
        )}

        {view === 'workspace' && (
          <WorkspaceView
            lang={lang}
            user={user}
            myArtisan={myArtisan}
            myProducts={myProducts}
            allProducts={products}
            wishlistIds={wishlistIds}
            workshopRecords={workshopRecords}
            orders={orders}
            onOpenAuth={openAuthModal}
            onSaveArtisan={handleSaveArtisan}
            onCreateProduct={handleCreateProduct}
            onTogglePublish={handleTogglePublish}
            onAdjustStock={handleAdjustStock}
            onDeleteProduct={handleDeleteProduct}
            onLogWorkshopBatch={handleLogWorkshopBatch}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onOpenPassport={(pid) => {
              setSelectedPassportId(pid);
              setView('passport');
            }}
            onAddToBag={addToBag}
            getCartQty={getCartQty}
            onUpdateCartQty={handleUpdateCartQty}
            suggestedFairPrice={suggestedFairPrice}
            onConsumeSuggestedFairPrice={() => setSuggestedFairPrice(null)}
            onNavigateTab={(tabView) => setView(tabView)}
            activeSubTab={workspaceTab}
            onChangeSubTab={setWorkspaceTab}
            onOpenTutorial={() => setTutorialOpen(true)}
          />
        )}
        </div>
      </main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-[#E2D4BA] bg-[#FFFDF8] mt-8 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-[#1E1711]">
              <GombeBrandMark className="w-7 h-7" />
              {t('brand')}
            </p>
            <p className="text-xs text-[#5D5044] max-w-md leading-relaxed">{t('footerTag')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#5D5044]">
            {user?.role !== 'customer' && (
              <>
                <button type="button" onClick={() => setView('pricing')} className="hover:text-[#B33B22] cursor-pointer">{lang === 'kn' ? 'ಬೆಲೆ ಲೆಕ್ಕ' : 'Price Toy'}</button>
                <button type="button" onClick={() => setView('schemes')} className="hover:text-[#B33B22] cursor-pointer">{t('navSchemes')}</button>
                <button type="button" onClick={() => setView('certifications')} className="hover:text-[#B33B22] cursor-pointer">{t('workspaceCerts')}</button>
              </>
            )}
            <button type="button" onClick={() => setView('contact')} className="hover:text-[#B33B22] cursor-pointer">
              {lang === 'kn' ? 'ಸಂಪರ್ಕಿಸಿ' : 'Contact'}
            </button>
            <button type="button" onClick={() => setA11yOpen(true)} className="hover:text-[#B33B22] cursor-pointer">{t('accessibility')}</button>
            <button type="button" onClick={() => setView('gombesaathi')} className="inline-flex items-center gap-1 text-[#134739] font-semibold hover:underline cursor-pointer">
              <Sparkles className="w-3.5 h-3.5" />
              {t('openAiAssistant')}
            </button>
            {user && (
              <>
                <button type="button" onClick={() => setProfileOpen(true)} className="hover:text-[#1E1711] cursor-pointer">
                  {lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}
                </button>
                <button type="button" onClick={() => void handleSignOut()} className="hover:text-[#B33B22] cursor-pointer">
                  {t('navSignOut')}
                </button>
              </>
            )}
          </div>
        </div>
        <div className="border-t border-[#E2D4BA] bg-[#FAF4E8]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#5D5044]">
            <p>
              {lang === 'kn'
                ? '© 2026 ಗೊಂಬೆಸತ್ಯ · ಟೀಮ್ ಸ್ಟ್ಯಾಟಿಕ್ · ಚನ್ನಪಟ್ಟಣ ಕುಶಲಕರ್ಮಿಗಳ ಡಿಜಿಟಲ್ ವೇದಿಕೆ.'
                : '© 2026 GombeSatya · Team Static · Channapatna Artisan Digital Ecosystem.'}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <span>
                {lang === 'kn'
                  ? 'ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಸಿಮ್ಯುಲೇಟೆಡ್ ಆರ್ಡರ್‌ಗಳು.'
                  : 'Demo preview — simulated checkout only.'}
              </span>
              <button
                type="button"
                onClick={() => handleOpenPortal('admin')}
                className="text-[#5D5044] hover:text-[#B33B22] underline-offset-2 hover:underline cursor-pointer"
              >
                {lang === 'kn' ? 'ಸಹಕಾರಿ ಆಡಳಿತ ಲಾಗಿನ್' : 'Cooperative Desk'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => {
          postAuthTargetRef.current = null;
          setAuthOpen(false);
          setAuthError(null);
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onDemoPersona={handleDemoPersona}
        onDemoLogin={handleDemoLogin}
        onDemoRegister={handleDemoRegister}
        onAdminClaim={handleAdminClaim}
        error={authError}
        loading={authLoading}
      />

      <ProfileModal
        open={profileOpen}
        lang={lang}
        user={user}
        wishlistCount={wishlistIds.size}
        orderCount={orders.length}
        onClose={() => setProfileOpen(false)}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
        onOpenAccessibility={() => {
          setProfileOpen(false);
          setA11yOpen(true);
        }}
        onNavigate={(next) => {
          setProfileOpen(false);
          setView(next);
        }}
      />

      <AccessibilityPanel
        open={a11yOpen}
        lang={lang}
        prefs={a11yPrefs}
        onClose={() => setA11yOpen(false)}
        onChangeLang={(next) => void handleSetLang(next)}
        onChangePrefs={setA11yPrefs}
      />

      <CartDrawer
        open={cartOpen}
        lang={lang}
        items={cart}
        user={user}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(productId, delta) => {
          const prod = products.find((p) => p.id === productId);
          const maxAvail = prod ? Math.max(0, prod.stock - prod.reservedStock) : 99;
          setCart((prev) =>
            prev
              .map((i) => {
                if (i.productId !== productId) return i;
                const nextQty = i.quantity + delta;
                if (delta > 0 && nextQty > maxAvail) {
                  showToast(
                    lang === 'kn'
                      ? `ದಾಸ್ತಾನಿನಲ್ಲಿ ಕೇವಲ ${maxAvail} ಮಾತ್ರ ಲಭ್ಯವಿವೆ.`
                      : `Only ${maxAvail} available in stock.`,
                  );
                  return i;
                }
                return { ...i, quantity: Math.max(0, nextQty) };
              })
              .filter((i) => i.quantity > 0),
          );
        }}
        onRemove={(productId) => setCart((prev) => prev.filter((i) => i.productId !== productId))}
        onMoveToWishlist={handleMoveToWishlist}
        onClearBag={handleClearBag}
        onPlaceOrder={handlePlaceOrder}
        onOpenAuth={() => {
          setCartOpen(false);
          openAuthModal();
        }}
      />

      <ArtisanTutorialPlayer
        lang={lang}
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onJumpTo={(nextView, subTab) => {
          if (subTab) setWorkspaceTab(subTab);
          setView(nextView);
        }}
      />

      {!skipIntroForPassport && !selectedPassportId && (
        <IntroSplash lang={lang} onFinish={() => {}} />
      )}

      <AuthTransitionOverlay
        mode={authTransition?.mode ?? null}
        lang={lang}
        message={authTransition?.message}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#1B1612] text-[#FFFDF9] text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border border-[#B57612]/40 no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
