import crypto from 'crypto';
import fs from 'fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { calculateFairPricing, type PricingInputs } from './src/lib/pricing.ts';

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// ------------------------------------------------------------------
// Persistent Local Demo Store (.data/demo-store.json)
// Passwords are stored strictly as scrypt hashes + per-user random salt.
// Active session tokens remain in memory only (never written to disk).
// ------------------------------------------------------------------
const DATA_DIR = path.resolve(__dirname, '.data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'demo-store.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

type DemoRole = 'customer' | 'artisan' | 'admin';

interface DemoAccount {
  uid: string;
  email: string;
  displayName: string;
  role: DemoRole;
  language: 'en' | 'kn';
  city: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface DemoOrder {
  id: string;
  buyerId: string;
  buyerName: string;
  shippingCity: string;
  shippingAddress: string;
  paymentMethodLabel: string;
  promoCode: string;
  discountAmount: number;
  shippingFee: number;
  artisanOwnerIds: string[];
  items: Array<{
    productId: string;
    productName: string;
    artisanId: string;
    artisanName: string;
    unitPrice: number;
    quantity: number;
    imageUrl?: string;
  }>;
  totalAmount: number;
  status: 'placed' | 'confirmed' | 'crafting' | 'shipped' | 'delivered' | 'cancelled';
  isSimulated: true;
  createdAt: string;
}

interface PersistedDemoStore {
  version: number;
  adminClaimed: boolean;
  accounts: DemoAccount[];
  wishlists: Record<string, string[]>;
  orders: Record<string, DemoOrder[]>;
  scenarios: Record<string, Array<Record<string, unknown>>>;
  workshopRecords: Record<string, Array<Record<string, unknown>>>;
  artisans: Array<Record<string, unknown>>;
  products: Array<Record<string, unknown>>;
  passports: Array<Record<string, unknown>>;
  certifications: Array<Record<string, unknown>>;
  observations: Array<Record<string, unknown>>;
  reviews: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
  inquiries: Array<Record<string, unknown>>;
  stockDeltas: Record<string, number>;
}

const hashPassword = (password: string, salt?: string) => {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
};

const verifyPassword = (password: string, salt: string, storedHash: string): boolean => {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
};

const accountsByEmail = new Map<string, DemoAccount>();
const accountsById = new Map<string, DemoAccount>();
const sessions = new Map<string, string>(); // token -> uid (memory only)
const demoWishlists = new Map<string, Set<string>>();
const demoOrdersByUser = new Map<string, DemoOrder[]>();
const demoScenariosByUser = new Map<string, Array<Record<string, unknown>>>();
const demoWorkshopByUser = new Map<string, Array<Record<string, unknown>>>();
let demoArtisans: Array<Record<string, unknown>> = [];
let demoProducts: Array<Record<string, unknown>> = [];
let demoPassports: Array<Record<string, unknown>> = [];
let demoCertifications: Array<Record<string, unknown>> = [];
let demoObservations: Array<Record<string, unknown>> = [];
let demoReviews: Array<Record<string, unknown>> = [];
let demoAuditLogs: Array<Record<string, unknown>> = [];
let demoInquiries: Array<Record<string, unknown>> = [];
let demoStockDeltas: Record<string, number> = {};
let adminClaimed = false;

const saveStore = () => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const wishlistsObj: Record<string, string[]> = {};
    for (const [uid, set] of demoWishlists.entries()) wishlistsObj[uid] = Array.from(set);
    const ordersObj: Record<string, DemoOrder[]> = {};
    for (const [uid, list] of demoOrdersByUser.entries()) ordersObj[uid] = list;
    const scenariosObj: Record<string, Array<Record<string, unknown>>> = {};
    for (const [uid, list] of demoScenariosByUser.entries()) scenariosObj[uid] = list;
    const workshopObj: Record<string, Array<Record<string, unknown>>> = {};
    for (const [uid, list] of demoWorkshopByUser.entries()) workshopObj[uid] = list;

    const payload: PersistedDemoStore = {
      version: 1,
      adminClaimed,
      accounts: Array.from(accountsById.values()),
      wishlists: wishlistsObj,
      orders: ordersObj,
      scenarios: scenariosObj,
      workshopRecords: workshopObj,
      artisans: demoArtisans,
      products: demoProducts,
      passports: demoPassports,
      certifications: demoCertifications,
      observations: demoObservations,
      reviews: demoReviews,
      auditLogs: demoAuditLogs,
      inquiries: demoInquiries,
      stockDeltas: demoStockDeltas,
    };

    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (error) {
    console.error('Failed to persist demo store:', error);
  }
};

const registerPersona = (
  uid: string,
  email: string,
  displayName: string,
  role: 'customer' | 'artisan',
  city: string,
) => {
  if (accountsByEmail.has(email.toLowerCase())) return;
  const { salt, hash } = hashPassword(crypto.randomBytes(24).toString('hex'));
  const acc: DemoAccount = {
    uid,
    email,
    displayName,
    role,
    language: 'en',
    city,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  accountsByEmail.set(email.toLowerCase(), acc);
  accountsById.set(uid, acc);
};

const loadStore = () => {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const data = JSON.parse(raw) as Partial<PersistedDemoStore>;
      adminClaimed = Boolean(data.adminClaimed);
      for (const acc of data.accounts ?? []) {
        if (acc && acc.uid && acc.email && acc.salt && acc.passwordHash) {
          accountsByEmail.set(acc.email.toLowerCase(), acc);
          accountsById.set(acc.uid, acc);
        }
      }
      for (const [uid, list] of Object.entries(data.wishlists ?? {})) {
        demoWishlists.set(uid, new Set(Array.isArray(list) ? list : []));
      }
      for (const [uid, list] of Object.entries(data.orders ?? {})) {
        demoOrdersByUser.set(uid, Array.isArray(list) ? list : []);
      }
      for (const [uid, list] of Object.entries(data.scenarios ?? {})) {
        demoScenariosByUser.set(uid, Array.isArray(list) ? list : []);
      }
      for (const [uid, list] of Object.entries(data.workshopRecords ?? {})) {
        demoWorkshopByUser.set(uid, Array.isArray(list) ? list : []);
      }
      demoArtisans = Array.isArray(data.artisans) ? data.artisans : [];
      demoProducts = Array.isArray(data.products) ? data.products : [];
      demoPassports = Array.isArray(data.passports) ? data.passports : [];
      demoCertifications = Array.isArray(data.certifications) ? data.certifications : [];
      demoObservations = Array.isArray(data.observations) ? data.observations : [];
      demoReviews = Array.isArray(data.reviews) ? data.reviews : [];
      demoAuditLogs = Array.isArray(data.auditLogs) ? data.auditLogs : [];
      demoInquiries = Array.isArray(data.inquiries) ? data.inquiries : [];
      demoStockDeltas =
        data.stockDeltas && typeof data.stockDeltas === 'object' ? data.stockDeltas : {};
    }
  } catch (error) {
    console.warn('Could not load existing demo store, starting fresh:', error);
  }

const seedInitialDemoData = () => {
  // Always ensure the 3 starter artisan personas & buyer persona exist
  registerPersona('demo-artisan-01', 'artisan.demo@gombesatya.local', 'Raghavendra Rao', 'artisan', 'Channapatna');
  registerPersona('demo-artisan-02', 'meenakshi.artisan@gombesatya.local', 'Meenakshi Sundaram', 'artisan', 'Channapatna');
  registerPersona('demo-artisan-03', 'mahesh.artisan@gombesatya.local', 'Mahesh Kumar', 'artisan', 'Channapatna');
  registerPersona('demo-customer-01', 'buyer.demo@gombesatya.local', 'Ananya (Demo Buyer)', 'customer', 'Bengaluru');

  // Optional persistent Admin account configured strictly via server-side env vars.
  // When ADMIN_EMAIL + ADMIN_PASSWORD (8+ chars) are set (e.g. in Render Environment),
  // the admin account is restored on every restart and one-time Setup Admin stays locked.
  const envAdminEmail = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD ?? '';
  const envAdminName = (process.env.ADMIN_NAME ?? '').trim().slice(0, 80) || 'GombeSatya Cooperative Admin';
  if (envAdminEmail && envAdminEmail.includes('@') && envAdminPassword.length >= 8) {
    const existingAdmin = accountsByEmail.get(envAdminEmail);
    const uid = existingAdmin?.uid ?? 'demo-admin-env';
    const { salt, hash } = hashPassword(envAdminPassword);
    const adminAcc: DemoAccount = {
      uid,
      email: envAdminEmail,
      displayName: envAdminName,
      role: 'admin',
      language: existingAdmin?.language ?? 'en',
      city: existingAdmin?.city ?? 'Channapatna',
      salt,
      passwordHash: hash,
      createdAt: existingAdmin?.createdAt ?? new Date().toISOString(),
    };
    accountsByEmail.set(envAdminEmail, adminAcc);
    accountsById.set(uid, adminAcc);
    adminClaimed = true;
  }

  // Helper for idempotent seeding without overwriting user-edited records
  const ensureById = (list: Array<Record<string, unknown>>, key: string, item: Record<string, unknown>) => {
    if (!list.some((existing) => existing[key] === item[key])) {
      list.push(item);
    }
  };

  // Pre-seeded live artisan workshops (distinct IDs from read-only seedCatalog entries)
  const seededArtisans: Array<Record<string, unknown>> = [
    {
      id: 'art-demo-raghavendra',
      ownerId: 'demo-artisan-01',
      name: 'Raghavendra Rao',
      nameKn: 'ರಾಘವೇಂದ್ರ ರಾವ್',
      workshopName: 'Raghavendra Heritage Latheworks',
      workshopNameKn: 'ರಾಘವೇಂದ್ರ ಪಾರಂಪರಿಕ ಕಾರ್ಯಾಗಾರ',
      location: 'Bazaar Street, Channapatna',
      specialisation: 'Musical rattles, temple dolls & lacquered learning sets',
      yearsExperience: 16,
      bio: 'Runs a sunlit family lathe workshop turning seasoned Aale Mara into child-safe rattles, stacking towers, and carved desk elephants finished exclusively with natural vegetable lacquer.',
      bioKn: 'ಆಲೆ ಮರವನ್ನು ಸಾಂಪ್ರದಾಯಿಕ ಲೇಥ್ ಯಂತ್ರದಲ್ಲಿ ಕೆತ್ತಿ, ನೈಸರ್ಗಿಕ ತರಕಾರಿ ಅರಗು ಬಣ್ಣಗಳಿಂದ ಗಿಲಕಿಗಳು, ರಿಂಗ್ ಗೋಪುರ ಮತ್ತು ಆನೆಗಳನ್ನು ತಯಾರಿಸುವ ಕುಟುಂಬ ಕಾರ್ಯಾಗಾರ.',
      photoUrl: '/src/assets/images/artisan_portrait_master_1797780063330.jpg',
      skills: ['Pedal-lathe turning', 'Vegetable lacquer finishing', 'Child-safe rounding'],
      verificationStatus: 'verified',
      giClaimNote: 'Pre-seeded demo workshop ready for live editing and QR verification.',
      isDemoData: true,
    },
    {
      id: 'art-demo-meenakshi',
      ownerId: 'demo-artisan-02',
      name: 'Meenakshi Sundaram',
      nameKn: 'ಮೀನಾಕ್ಷಿ ಸುಂದರಂ',
      workshopName: 'Sandal Valley Toy Guild',
      workshopNameKn: 'ಶ್ರೀಗಂಧ ಕಣಿವೆ ಆಟಿಕೆ ಸಂಘ',
      location: 'Satanur Road, Channapatna',
      specialisation: 'Botanical dye kitchen sets & lacquered spice jars',
      yearsExperience: 14,
      bio: 'Leads a women’s turning circle crafting heirloom dining accents and miniature kitchenware coated in food-safe natural shellac and botanical turmeric/indigo hues.',
      bioKn: 'ಮಹಿಳಾ ಕುಶಲಕರ್ಮಿಗಳ ತಂಡದೊಂದಿಗೆ ಆಹಾರ-ಸುರಕ್ಷಿತ ನೈಸರ್ಗಿಕ ಅರಗು ಮತ್ತು ಅರಿಶಿನ-ನೀಲಿ ಬಣ್ಣಗಳಲ್ಲಿ ಅಡುಗೆ ಮನೆ ಅಲಂಕಾರಿಕ ಸೆಟ್‌ಗಳನ್ನು ತಯಾರಿಸುತ್ತಾರೆ.',
      photoUrl: '/src/assets/images/artisan_woman_portrait_1797868605411.jpg',
      skills: ['Food-safe lac sealing', 'Natural botanical dyes', 'Miniature hollow turning'],
      verificationStatus: 'submitted',
      giClaimNote: 'Pending cooperative verification review in Admin Queue.',
      isDemoData: true,
    },
    {
      id: 'art-demo-mahesh',
      ownerId: 'demo-artisan-03',
      name: 'Mahesh Kumar',
      nameKn: 'ಮಹೇಶ್ ಕುಮಾರ್',
      workshopName: 'Kengal Woodturners Co-op',
      workshopNameKn: 'ಕೆಂಗಲ್ ಮರದ ಕಲಾ ಸಹಕಾರಿ',
      location: 'Kengal Road, Channapatna',
      specialisation: 'Pull-along trains, abacus kits & chess boards',
      yearsExperience: 9,
      bio: 'Combines traditional Channapatna pedal-lathe symmetry with sturdy heirloom wooden engines and classroom counting toys built for schools across Karnataka.',
      bioKn: 'ಸಾಂಪ್ರದಾಯಿಕ ಲೇಥ್ ಕೌಶಲ್ಯದೊಂದಿಗೆ ಶಾಲೆಗಳು ಮತ್ತು ಮನೆಗಳಿಗೆ ಬಾಳಿಕೆ ಬರುವ ಎಳೆಯುವ ರೈಲು ಮತ್ತು ಕಲಿಕಾ ಆಟಿಕೆಗಳನ್ನು ನಿರ್ಮಿಸುತ್ತಾರೆ.',
      photoUrl: '/src/assets/images/artisan_young_portrait_1797868633366.jpg',
      skills: ['Axle & wheel joinery', 'Classroom toy batches', 'Fine concentric striping'],
      verificationStatus: 'under_review',
      giClaimNote: 'Under review for natural vegetable-dye safety declaration.',
      isDemoData: true,
    },
  ];
  for (const a of seededArtisans) ensureById(demoArtisans, 'id', a);

  // Pre-seeded registered toys across the 3 workshops (distinct IDs & passport IDs)
  const seededProducts: Array<Record<string, unknown>> = [
    {
      id: 'prod-demo-ragh-01',
      artisanId: 'art-demo-raghavendra',
      ownerId: 'demo-artisan-01',
      name: 'Dasara Lacquer Rattle Trio',
      nameKn: 'ದಸರಾ ಅರಗು ಗಿಲಕಿ ಸೆಟ್',
      category: 'Baby & Sensory',
      material: 'Seasoned Aale Mara & non-toxic vegetable lac',
      dimensions: '15 cm length · set of 3 rattles',
      description: 'Gentle hand-turned acoustic rattles finished with turmeric gold, vermilion, and forest green lac sticks. Smooth rounded grip for infants.',
      descriptionKn: 'ಅರಿಶಿನ, ಕೆಂಪು ಮತ್ತು ಹಸಿರು ನೈಸರ್ಗಿಕ ಅರಗು ಬಣ್ಣಗಳಿಂದ ತಯಾರಿಸಿದ ಮಕ್ಕಳ ಸುರಕ್ಷಿತ ಗಿಲಕಿಗಳ ಸೆಟ್.',
      imageUrl: '/src/assets/images/toy_maraca_rattle_1797785846910.jpg',
      sellingPrice: 790,
      stock: 18,
      reservedStock: 2,
      isPublished: true,
      passportId: 'GS-CP-2026-0201',
      verificationStatus: 'verified',
      isDemoData: true,
    },
    {
      id: 'prod-demo-ragh-02',
      artisanId: 'art-demo-raghavendra',
      ownerId: 'demo-artisan-01',
      name: 'Channapatna Mini Stacking Rings',
      nameKn: 'ಚನ್ನಪಟ್ಟಣ ಮಿನಿ ರಿಂಗ್ ಗೋಪುರ',
      category: 'Learning Toys',
      material: 'Aale Mara hardwood & natural botanical dyes',
      dimensions: '18 cm height · 5 thick turned rings',
      description: 'Early motor-skill stacking tower sanded splinter-free and burnished with screw-pine leaf for a gentle heirloom shine.',
      descriptionKn: 'ಮಕ್ಕಳ ಕಲಿಕೆಗೆ ಸೂಕ್ತವಾದ ನುಣುಪಾದ 5 ಮರದ ರಿಂಗ್‌ಗಳ ನೈಸರ್ಗಿಕ ಬಣ್ಣದ ಗೋಪುರ.',
      imageUrl: '/src/assets/images/toy_ring_stacker_1797868603841.jpg',
      sellingPrice: 840,
      stock: 12,
      reservedStock: 0,
      isPublished: true,
      passportId: 'GS-CP-2026-0202',
      verificationStatus: 'submitted',
      isDemoData: true,
    },
    {
      id: 'prod-demo-ragh-03',
      artisanId: 'art-demo-raghavendra',
      ownerId: 'demo-artisan-01',
      name: 'Hand-Turned Elephant Bookends',
      nameKn: 'ಕೈಯಿಂದ ಕೆತ್ತಿದ ಮರದ ಆನೆ ಬುಕ್‌ಎಂಡ್',
      category: 'Home Decor',
      material: 'Seasoned Aale Mara & natural mineral lac',
      dimensions: '16 cm height · weighted pair',
      description: 'Inspired by Mysuru royal processions, these lacquered elephant bookends brighten study shelves with fine hand-drawn saddle motifs.',
      descriptionKn: 'ಮೈಸೂರು ದಸರಾ ಅಲಂಕಾರದಿಂದ ಪ್ರೇರಿತವಾದ ಅಧ್ಯಯನ ಮೇಜಿನ ಮರದ ಆನೆ ಜೋಡಿ.',
      imageUrl: '/src/assets/images/toy_elephant_pair_1797785848176.jpg',
      sellingPrice: 1690,
      stock: 7,
      reservedStock: 1,
      isPublished: true,
      passportId: 'GS-CP-2026-0203',
      verificationStatus: 'under_review',
      isDemoData: true,
    },
    {
      id: 'prod-demo-meen-01',
      artisanId: 'art-demo-meenakshi',
      ownerId: 'demo-artisan-02',
      name: 'Botanical Lac Spice Set (7-Pc)',
      nameKn: 'ನೈಸರ್ಗಿಕ ಅರಗು ಮಸಾಲೆ ಡಬ್ಬಿ ಸೆಟ್',
      category: 'Home Decor',
      material: 'Turned ivory wood & food-safe natural shellac',
      dimensions: '14 cm jar · bowl + 5 mini spoons',
      description: 'Warm dining table spice vessels displaying concentric Channapatna striping in terracotta, saffron gold, and deep forest green.',
      descriptionKn: 'ಊಟದ ಮೇಜಿಗೆ ಸೊಗಸು ನೀಡುವ, ಆಹಾರ-ಸುರಕ್ಷಿತ ನೈಸರ್ಗಿಕ ಅರಗು ಲೇಪಿತ ಮಸಾಲೆ ಸೆಟ್.',
      imageUrl: '/src/assets/images/toy_spice_box_1797785848145.jpg',
      sellingPrice: 1380,
      stock: 10,
      reservedStock: 0,
      isPublished: true,
      passportId: 'GS-CP-2026-0204',
      verificationStatus: 'submitted',
      isDemoData: true,
    },
    {
      id: 'prod-demo-mahesh-01',
      artisanId: 'art-demo-mahesh',
      ownerId: 'demo-artisan-03',
      name: 'Classic Channapatna Pull Engine',
      nameKn: 'ಸಾಂಪ್ರದಾಯಿಕ ಎಳೆಯುವ ಮರದ ರೈಲು',
      category: 'Pull-Along Toys',
      material: 'Aale Mara hardwood, wooden dowels & cotton cord',
      dimensions: '48 cm × 9 cm × 12 cm',
      description: 'Sturdy lathe-turned locomotive with linked cargo cars coated in natural indigo, turmeric ochre, and vermilion lacquer.',
      descriptionKn: 'ಗಟ್ಟಿಮುಟ್ಟಾದ ಮರದ ಚಕ್ರಗಳು ಮತ್ತು ನೈಸರ್ಗಿಕ ಬಣ್ಣಗಳಿಂದ ಅಲಂಕರಿಸಲಾದ ಎಳೆಯುವ ರೈಲು.',
      imageUrl: '/src/assets/images/toy_wooden_train_1797780058053.jpg',
      sellingPrice: 1620,
      stock: 8,
      reservedStock: 0,
      isPublished: true,
      passportId: 'GS-CP-2026-0205',
      verificationStatus: 'under_review',
      isDemoData: true,
    },
  ];
  for (const p of seededProducts) ensureById(demoProducts, 'id', p);

  // Matching Craft Passports for every seeded toy
  for (const p of seededProducts) {
    const art = seededArtisans.find((a) => a.id === p.artisanId) ?? seededArtisans[0];
    const vStatus = String(p.verificationStatus ?? 'submitted');
    ensureById(demoPassports, 'passportId', {
      passportId: p.passportId,
      ownerId: p.ownerId,
      productId: p.id,
      artisanId: art.id,
      productName: p.name,
      artisanName: art.name,
      workshopName: art.workshopName,
      origin: art.location,
      material: p.material,
      dimensions: p.dimensions,
      craftTechnique: art.specialisation,
      verificationTier: vStatus === 'verified' ? 'platform_verified' : 'submitted',
      verificationNote:
        vStatus === 'verified'
          ? 'Platform-verified workshop documentation (demo record). Official GI certification is issued by the GI Registry.'
          : 'Submitted artisan details awaiting Cooperative Desk approval.',
      isDemoData: true,
    });
  }

  // Pending certification requests for Admin Verification Queue (linked to real artisan IDs)
  const seededCerts: Array<Record<string, unknown>> = [
    {
      id: 'CERT-DEMO-101',
      ownerId: 'demo-artisan-02',
      artisanId: 'art-demo-meenakshi',
      docType: 'Workshop & GI Craft Proof',
      title: 'Sandal Valley Toy Guild — Annual GI Documentation',
      issuer: 'Channapatna Cluster Office (Demo)',
      referenceCode: 'GI-CP-2026-441',
      claimTier: 'submitted',
      status: 'submitted',
      notes: 'Includes workshop photo confirmation and natural shellac supplier note.',
    },
    {
      id: 'CERT-DEMO-102',
      ownerId: 'demo-artisan-03',
      artisanId: 'art-demo-mahesh',
      docType: 'Natural Dye Safety Declaration',
      title: 'Kengal Woodturners Co-op — Lead-Free Lacquer Self-Audit',
      issuer: 'Artisan Co-op Desk (Demo)',
      referenceCode: 'DYE-CP-2026-209',
      claimTier: 'submitted',
      status: 'under_review',
      notes: 'Checked vegetable dye pigment receipts for indigo, turmeric, and kumkum.',
    },
    {
      id: 'CERT-DEMO-103',
      ownerId: 'demo-artisan-01',
      artisanId: 'art-demo-raghavendra',
      docType: 'Artisan Identity Card (Pehchan)',
      title: 'Raghavendra Rao — Renewal Identity Verification',
      issuer: 'DC Handicrafts (Demo Ref)',
      referenceCode: 'PEH-KA-2026-883',
      claimTier: 'submitted',
      status: 'submitted',
      notes: 'Awaiting Cooperative Desk confirmation of updated workshop address.',
    },
    {
      id: 'CERT-DEMO-104',
      ownerId: 'demo-owner-2',
      artisanId: 'art-kaveri-demo',
      docType: 'Batch Lacquer Finish Certificate',
      title: 'Kaveramma Collective — Child-Safe Turning Inspection',
      issuer: 'Local Craft Guild (Demo)',
      referenceCode: 'LAC-CP-2026-118',
      claimTier: 'submitted',
      status: 'under_review',
      notes: 'Pending final cooperative review before switching badge to verified.',
    },
  ];
  for (const c of seededCerts) ensureById(demoCertifications, 'id', c);

  // Batch cost logs & saved pricing scenarios for Demo Artisan (Raghavendra)
  const raghWorkshop = demoWorkshopByUser.get('demo-artisan-01') ?? [];
  ensureById(raghWorkshop, 'id', {
    id: 'WR-DEMO-01',
    ownerId: 'demo-artisan-01',
    productId: 'prod-demo-ragh-01',
    batchName: 'October Rattle Batch (20 sets)',
    quantity: 20,
    woodCost: 1800,
    lacquerCost: 900,
    labourHours: 14,
    labourRate: 180,
    finishingCost: 300,
    packagingCost: 420,
    transportCost: 220,
    overheadCost: 360,
    wastagePct: 6,
    totalCost: 6911.2,
    unitCost: 345.56,
    notes: 'Seasoned Aale Mara logs from Ramanagara depot; zero cracked blanks.',
  });
  ensureById(raghWorkshop, 'id', {
    id: 'WR-DEMO-02',
    ownerId: 'demo-artisan-01',
    productId: 'prod-demo-ragh-02',
    batchName: 'Mini Ring Stacker Batch (15 pcs)',
    quantity: 15,
    woodCost: 2100,
    lacquerCost: 1050,
    labourHours: 16,
    labourRate: 180,
    finishingCost: 350,
    packagingCost: 380,
    transportCost: 240,
    overheadCost: 400,
    wastagePct: 8,
    totalCost: 7992,
    unitCost: 532.8,
    notes: 'Botanical turmeric & indigo batches finished with screw-pine burnish.',
  });
  demoWorkshopByUser.set('demo-artisan-01', raghWorkshop);

  const raghScenarios = demoScenariosByUser.get('demo-artisan-01') ?? [];
  ensureById(raghScenarios, 'id', {
    id: 'SCN-DEMO-01',
    ownerId: 'demo-artisan-01',
    title: 'Direct Retail Rattle Trio (20 sets)',
    productId: 'prod-demo-ragh-01',
    quantity: 20,
    unitCost: 345.56,
    sellingPrice: 790,
    grossMarginPct: 56.26,
    desiredMarkupPct: 128,
  });
  ensureById(raghScenarios, 'id', {
    id: 'SCN-DEMO-02',
    ownerId: 'demo-artisan-01',
    title: 'Preschool Bulk Quote — Ring Stacker',
    productId: 'prod-demo-ragh-02',
    quantity: 15,
    unitCost: 532.8,
    sellingPrice: 840,
    grossMarginPct: 36.57,
    desiredMarkupPct: 58,
  });
  demoScenariosByUser.set('demo-artisan-01', raghScenarios);

  // Pre-seeded simulated orders visible to Customer, Artisan, and Admin
  const buyerOrders = demoOrdersByUser.get('demo-customer-01') ?? [];
  if (!buyerOrders.some((o) => o.id === 'ORD-DEMO-301')) {
    buyerOrders.push({
      id: 'ORD-DEMO-301',
      buyerId: 'demo-customer-01',
      buyerName: 'Ananya (Demo Buyer)',
      shippingCity: 'Bengaluru',
      shippingAddress: '14, 2nd Cross, Indiranagar',
      paymentMethodLabel: 'Simulated UPI Preview',
      promoCode: '',
      discountAmount: 0,
      shippingFee: 120,
      artisanOwnerIds: ['demo-artisan-01'],
      items: [
        {
          productId: 'prod-demo-ragh-01',
          productName: 'Dasara Lacquer Rattle Trio',
          artisanId: 'art-demo-raghavendra',
          artisanName: 'Raghavendra Rao',
          unitPrice: 790,
          quantity: 2,
          imageUrl: '/src/assets/images/toy_maraca_rattle_1797785846910.jpg',
        },
      ],
      totalAmount: 1700,
      status: 'confirmed',
      isSimulated: true,
      createdAt: new Date().toISOString(),
    });
  }
  if (!buyerOrders.some((o) => o.id === 'ORD-DEMO-302')) {
    buyerOrders.push({
      id: 'ORD-DEMO-302',
      buyerId: 'demo-customer-01',
      buyerName: 'Ananya (Demo Buyer)',
      shippingCity: 'Mysuru',
      shippingAddress: '88, Gokulam 3rd Stage',
      paymentMethodLabel: 'Simulated Card Preview',
      promoCode: 'GOMBE10',
      discountAmount: 169,
      shippingFee: 120,
      artisanOwnerIds: ['demo-artisan-01'],
      items: [
        {
          productId: 'prod-demo-ragh-03',
          productName: 'Hand-Turned Elephant Bookends',
          artisanId: 'art-demo-raghavendra',
          artisanName: 'Raghavendra Rao',
          unitPrice: 1690,
          quantity: 1,
          imageUrl: '/src/assets/images/toy_elephant_pair_1797785848176.jpg',
        },
      ],
      totalAmount: 1641,
      status: 'crafting',
      isSimulated: true,
      createdAt: new Date().toISOString(),
    });
  }
  demoOrdersByUser.set('demo-customer-01', buyerOrders);

  // Pre-seeded Cooperative Desk Inbox inquiries
  ensureById(demoInquiries, 'id', {
    id: 'INQ-DEMO-01',
    name: 'Vidya Rao (Koramangala Preschool)',
    email: 'vidya@example-preschool.in',
    topic: 'bulk_order',
    message: 'Looking for 45 non-toxic Channapatna ring stackers and infant rattles with QR Craft Passports for our new Montessori wing.',
    createdAt: new Date().toISOString(),
    status: 'new',
  });
  ensureById(demoInquiries, 'id', {
    id: 'INQ-DEMO-02',
    name: 'Shivarajappa (Akkur Village)',
    email: 'shivaraj.craft@example.in',
    topic: 'artisan_onboarding',
    message: 'Need help registering our family lathe workshop on GombeSatya and updating our PM Vishwakarma documentation.',
    createdAt: new Date().toISOString(),
    status: 'new',
  });

  // Initial Audit Log entry
  ensureById(demoAuditLogs, 'id', {
    id: 'LOG-DEMO-001',
    actorId: 'system',
    action: 'CLUSTER_BOOT_SEED',
    targetType: 'platform',
    targetId: 'gombesatya-demo',
    summary: 'Initialized starter Channapatna workshops, toy passports, sample orders, and pending verification queue.',
  });
};

seedInitialDemoData();
saveStore();
};

loadStore();

const toPublicUser = (acc: DemoAccount) => ({
  uid: acc.uid,
  email: acc.email,
  displayName: acc.displayName,
  role: acc.role,
  language: acc.language,
  city: acc.city,
  authMode: 'demo' as const,
});

const mintSession = (uid: string): string => {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, uid);
  return token;
};

interface DemoAuthRequest extends Request {
  demoUser?: DemoAccount;
}

const requireDemoAuth = (req: DemoAuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const uid = sessions.get(token);
  const acc = uid ? accountsById.get(uid) : undefined;
  if (!acc) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.demoUser = acc;
  next();
};

// Public status for demo auth UI
app.get('/api/auth/status', (_req, res) => {
  res.json({
    adminClaimed,
    persistentStorage: 'local_file',
    personas: [
      { key: 'artisan', label: 'Demo Artisan', email: 'artisan.demo@gombesatya.local', role: 'artisan' },
      { key: 'customer', label: 'Demo Customer', email: 'buyer.demo@gombesatya.local', role: 'customer' },
    ],
  });
});

// Public read of locally persisted demo catalog additions (artisans, published products, passports, observations, reviews)
app.get('/api/demo/public', (_req, res) => {
  res.json({
    artisans: demoArtisans,
    products: demoProducts.filter((p) => p.isPublished !== false),
    passports: demoPassports,
    observations: demoObservations,
    reviews: demoReviews,
    stockDeltas: demoStockDeltas,
  });
});

// Register a credentialed demo account (customer or artisan only — never admin)
app.post('/api/auth/register', (req, res) => {
  const { email, password, displayName, role, city } = (req.body ?? {}) as {
    email?: string;
    password?: string;
    displayName?: string;
    role?: string;
    city?: string;
  };
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';
  const cleanCity = typeof city === 'string' && city.trim() ? city.trim().slice(0, 80) : 'Bengaluru';

  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 160) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (cleanName.length < 2 || cleanName.length > 80) {
    res.status(400).json({ error: 'Please enter a display name (2–80 characters).' });
    return;
  }
  if (cleanPass.length < 6 || cleanPass.length > 128) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (accountsByEmail.has(cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    return;
  }

  const assignedRole: 'customer' | 'artisan' = role === 'artisan' ? 'artisan' : 'customer';
  const uid = `demo-usr-${crypto.randomBytes(6).toString('hex')}`;
  const { salt, hash } = hashPassword(cleanPass);
  const acc: DemoAccount = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    role: assignedRole,
    language: 'en',
    city: cleanCity,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  accountsByEmail.set(cleanEmail, acc);
  accountsById.set(uid, acc);
  saveStore();
  const token = mintSession(uid);
  res.status(201).json({ token, user: toPublicUser(acc) });
});

// Login with demo email + password (scrypt verification)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPass = typeof password === 'string' ? password : '';
  const acc = accountsByEmail.get(cleanEmail);
  if (!acc || !cleanPass || !verifyPassword(cleanPass, acc.salt, acc.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = mintSession(acc.uid);
  res.json({ token, user: toPublicUser(acc) });
});

// One-click preview sign-in strictly for non-privileged demo personas (artisan / customer)
app.post('/api/auth/demo-session', (req, res) => {
  const { persona } = (req.body ?? {}) as { persona?: string };
  const targetEmail =
    persona === 'artisan' ? 'artisan.demo@gombesatya.local' : 'buyer.demo@gombesatya.local';
  const acc = accountsByEmail.get(targetEmail);
  if (!acc) {
    res.status(404).json({ error: 'Demo profile unavailable.' });
    return;
  }
  const token = mintSession(acc.uid);
  res.json({ token, user: toPublicUser(acc) });
});

// First-run one-time local demo admin claim (locks automatically once claimed or when env admin is configured)
app.post('/api/auth/admin-claim', (req, res) => {
  const envAdminConfigured =
    Boolean((process.env.ADMIN_EMAIL ?? '').trim().includes('@')) &&
    (process.env.ADMIN_PASSWORD ?? '').length >= 8;
  if (adminClaimed || envAdminConfigured) {
    res.status(403).json({ error: 'Demo admin account is already configured. Please sign in normally.' });
    return;
  }
  const { email, password, displayName } = (req.body ?? {}) as {
    email?: string;
    password?: string;
    displayName?: string;
  };
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPass = typeof password === 'string' ? password : '';
  const cleanName = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 80) : 'GombeSatya Admin';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'Enter a valid admin email address.' });
    return;
  }
  if (cleanPass.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    return;
  }
  const uid = `demo-admin-${crypto.randomBytes(5).toString('hex')}`;
  const { salt, hash } = hashPassword(cleanPass);
  const acc: DemoAccount = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    role: 'admin',
    language: 'en',
    city: 'Channapatna',
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  accountsByEmail.set(cleanEmail, acc);
  accountsById.set(uid, acc);
  adminClaimed = true;
  saveStore();
  const token = mintSession(uid);
  res.status(201).json({ token, user: toPublicUser(acc) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    sessions.delete(header.slice('Bearer '.length).trim());
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireDemoAuth, (req: DemoAuthRequest, res) => {
  res.json({ user: toPublicUser(req.demoUser!) });
});

// Profile update for demo user
app.patch('/api/demo/profile', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const { displayName, city, language } = (req.body ?? {}) as {
    displayName?: string;
    city?: string;
    language?: 'en' | 'kn';
  };
  const acc = req.demoUser!;
  if (typeof displayName === 'string' && displayName.trim().length >= 2 && displayName.trim().length <= 80) {
    acc.displayName = displayName.trim();
  }
  if (typeof city === 'string' && city.trim().length <= 80) {
    acc.city = city.trim();
  }
  if (language === 'en' || language === 'kn') {
    acc.language = language;
  }
  saveStore();
  res.json({ user: toPublicUser(acc) });
});

// Fetch persisted demo user data (wishlists, orders, scenarios, workshop records, products, certs, audit logs)
app.get('/api/demo/data', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const acc = req.demoUser!;
  const uid = acc.uid;
  const wishlist = Array.from(demoWishlists.get(uid) ?? []);
  const buyerOrders = demoOrdersByUser.get(uid) ?? [];
  const artisanOrders: DemoOrder[] = [];
  for (const list of demoOrdersByUser.values()) {
    for (const o of list) {
      if (o.artisanOwnerIds.includes(uid) && o.buyerId !== uid) artisanOrders.push(o);
    }
  }
  const orders =
    acc.role === 'admin'
      ? Array.from(demoOrdersByUser.values()).flat()
      : [...buyerOrders, ...artisanOrders];
  const scenarios = demoScenariosByUser.get(uid) ?? [];
  const workshopRecords = demoWorkshopByUser.get(uid) ?? [];
  const myProducts =
    acc.role === 'admin'
      ? demoProducts
      : demoProducts.filter((p) => p.ownerId === uid);
  const certifications =
    acc.role === 'admin'
      ? demoCertifications
      : demoCertifications.filter((c) => c.ownerId === uid);
  const auditLogs = acc.role === 'admin' ? demoAuditLogs : [];
  const inquiries = acc.role === 'admin' ? demoInquiries : [];

  res.json({
    wishlist,
    orders,
    scenarios,
    workshopRecords,
    myProducts,
    certifications,
    auditLogs,
    inquiries,
  });
});

app.post('/api/demo/wishlist/toggle', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const { productId } = (req.body ?? {}) as { productId?: string };
  if (typeof productId !== 'string' || !productId.trim() || productId.length > 128) {
    res.status(400).json({ error: 'Valid productId required.' });
    return;
  }
  const uid = req.demoUser!.uid;
  const set = demoWishlists.get(uid) ?? new Set<string>();
  let saved = false;
  if (set.has(productId)) {
    set.delete(productId);
  } else {
    set.add(productId);
    saved = true;
  }
  demoWishlists.set(uid, set);
  saveStore();
  res.json({ saved, wishlist: Array.from(set) });
});

app.post('/api/demo/orders', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const body = (req.body ?? {}) as Partial<DemoOrder>;
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 20) {
    res.status(400).json({ error: 'Order must contain 1–20 items.' });
    return;
  }
  const subtotal = round2(
    body.items.reduce(
      (s, i) => s + Math.max(0, Number(i.unitPrice || 0)) * Math.max(1, Number(i.quantity || 1)),
      0,
    ),
  );
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase() : '';
  const discountAmount = promoCode === 'GOMBE10' ? round2(subtotal * 0.1) : 0;
  const shippingFee = promoCode === 'CHANNAPATNA' || subtotal >= 2000 ? 0 : 120;
  const totalAmount = round2(Math.max(1, subtotal - discountAmount + shippingFee));

  const order: DemoOrder = {
    id: `ORD-${Date.now().toString().slice(-6)}`,
    buyerId: req.demoUser!.uid,
    buyerName:
      typeof body.buyerName === 'string' && body.buyerName.trim()
        ? body.buyerName.trim().slice(0, 120)
        : req.demoUser!.displayName,
    shippingCity:
      typeof body.shippingCity === 'string' && body.shippingCity.trim()
        ? body.shippingCity.trim().slice(0, 100)
        : req.demoUser!.city,
    shippingAddress:
      typeof body.shippingAddress === 'string' ? body.shippingAddress.trim().slice(0, 300) : '',
    paymentMethodLabel:
      typeof body.paymentMethodLabel === 'string'
        ? body.paymentMethodLabel.slice(0, 60)
        : 'Simulated UPI Preview',
    promoCode,
    discountAmount,
    shippingFee,
    artisanOwnerIds: Array.isArray(body.artisanOwnerIds) ? body.artisanOwnerIds.slice(0, 10) : [],
    items: body.items.slice(0, 20),
    totalAmount,
    status: 'placed',
    isSimulated: true,
    createdAt: new Date().toISOString(),
  };

  // Decrement stock for demo user products or record sold delta for starter catalog products
  const updatedProducts: Array<Record<string, unknown>> = [];
  for (const item of order.items) {
    const qty = Math.max(1, Math.round(Number(item.quantity || 1)));
    const found = demoProducts.find((p) => p.id === item.productId);
    if (found) {
      found.stock = Math.max(0, Number(found.stock ?? 0) - qty);
      updatedProducts.push(found);
    } else {
      demoStockDeltas[item.productId] = (demoStockDeltas[item.productId] ?? 0) + qty;
    }
  }

  const uid = req.demoUser!.uid;
  const list = demoOrdersByUser.get(uid) ?? [];
  list.unshift(order);
  demoOrdersByUser.set(uid, list);
  saveStore();
  res.status(201).json({ order, stockDeltas: demoStockDeltas, updatedProducts });
});

app.patch('/api/demo/orders/:id/status', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const { status } = (req.body ?? {}) as { status?: DemoOrder['status'] };
  const allowed: DemoOrder['status'][] = ['placed', 'confirmed', 'crafting', 'shipped', 'delivered', 'cancelled'];
  if (!status || !allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const uid = req.demoUser!.uid;
  for (const list of demoOrdersByUser.values()) {
    const found = list.find((o) => o.id === req.params.id);
    if (found) {
      const canModify =
        found.buyerId === uid ||
        found.artisanOwnerIds.includes(uid) ||
        req.demoUser!.role === 'admin';
      if (!canModify) {
        res.status(403).json({ error: 'Not authorized to update this order.' });
        return;
      }
      found.status = status;
      saveStore();
      res.json({ order: found });
      return;
    }
  }
  res.status(404).json({ error: 'Order not found.' });
});

app.post('/api/demo/scenarios', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const scenario = {
    ...(req.body ?? {}),
    id: `SCN-${Date.now().toString().slice(-6)}`,
    ownerId: uid,
  };
  const list = demoScenariosByUser.get(uid) ?? [];
  list.unshift(scenario);
  demoScenariosByUser.set(uid, list.slice(0, 40));
  saveStore();
  res.status(201).json({ scenario });
});

app.delete('/api/demo/scenarios/:id', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const list = (demoScenariosByUser.get(uid) ?? []).filter((s) => s.id !== req.params.id);
  demoScenariosByUser.set(uid, list);
  saveStore();
  res.json({ ok: true });
});

// Artisan profile persistence
app.put('/api/demo/artisan', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const existingIdx = demoArtisans.findIndex((a) => a.ownerId === uid);
  const existing = existingIdx >= 0 ? demoArtisans[existingIdx] : null;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawPhoto = typeof body.photoUrl === 'string' ? body.photoUrl.trim() : '';
  const safePhoto =
    rawPhoto &&
    (rawPhoto.startsWith('/uploads/') ||
      rawPhoto.startsWith('/src/assets/') ||
      rawPhoto.startsWith('https://'))
      ? rawPhoto.slice(0, 500)
      : String(existing?.photoUrl ?? '/src/assets/images/artisan_portrait_master_1797780063330.jpg');
  const record: Record<string, unknown> = {
    id: existing?.id ?? `art-${uid.slice(0, 12)}`,
    ownerId: uid,
    name: String(body.name ?? '').slice(0, 120),
    workshopName: String(body.workshopName ?? '').slice(0, 140),
    location: String(body.location ?? '').slice(0, 120),
    specialisation: String(body.specialisation ?? '').slice(0, 140),
    yearsExperience: Number(body.yearsExperience ?? 0),
    bio: String(body.bio ?? '').slice(0, 2000),
    skills: Array.isArray(body.skills) ? body.skills.slice(0, 10) : [],
    photoUrl: safePhoto,
    verificationStatus: existing?.verificationStatus ?? 'not_submitted',
    isDemoData: true,
  };
  if (existingIdx >= 0) {
    demoArtisans[existingIdx] = record;
  } else {
    demoArtisans.unshift(record);
  }
  saveStore();
  res.json({ artisan: record });
});

// Upload compressed artisan product photo (saved under .data/uploads and served at /uploads/*)
app.post('/api/uploads/product-image', (req, res) => {
  const { dataUrl } = (req.body ?? {}) as { dataUrl?: string };
  if (typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Image payload required.' });
    return;
  }
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Unsupported image format. Please use JPG, PNG, or WebP.' });
    return;
  }
  const rawType = match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 16 || buf.length > 600 * 1024) {
    res.status(400).json({ error: 'Image must be between 16 bytes and 600 KB after compression.' });
    return;
  }
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  if ((rawType === 'png' && !isPng) || ((rawType === 'jpeg' || rawType === 'jpg') && !isJpeg) || (rawType === 'webp' && !isWebp)) {
    res.status(400).json({ error: 'File contents do not match the declared image type.' });
    return;
  }
  const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
  const filename = `prod-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  try {
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  } catch (error) {
    console.error('Product image upload failed:', error);
    res.status(500).json({ error: 'Could not save uploaded image.' });
  }
});

// Demo product & passport persistence
app.post('/api/demo/products', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const body = (req.body ?? {}) as { product?: Record<string, unknown>; passport?: Record<string, unknown> };
  if (!body.product || !body.passport) {
    res.status(400).json({ error: 'Product and passport payloads required.' });
    return;
  }
  const product = { ...body.product, ownerId: uid, isDemoData: true };
  const passport = { ...body.passport, ownerId: uid, isDemoData: true };
  demoProducts.unshift(product);
  demoPassports.unshift(passport);
  saveStore();
  res.status(201).json({ product, passport });
});

app.patch('/api/demo/products/:id', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const found = demoProducts.find((p) => p.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (found.ownerId !== uid && req.demoUser!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }
  const body = (req.body ?? {}) as {
    isPublished?: boolean;
    stock?: number;
    sellingPrice?: number;
    name?: string;
    category?: string;
    material?: string;
    dimensions?: string;
    description?: string;
  };
  if (typeof body.isPublished === 'boolean') found.isPublished = body.isPublished;
  if (typeof body.stock === 'number' && Number.isFinite(body.stock)) {
    found.stock = Math.max(0, Math.round(body.stock));
  }
  if (typeof body.sellingPrice === 'number' && Number.isFinite(body.sellingPrice) && body.sellingPrice > 0) {
    found.sellingPrice = round2(body.sellingPrice);
  }
  if (typeof body.name === 'string' && body.name.trim()) found.name = body.name.trim().slice(0, 160);
  if (typeof body.category === 'string' && body.category.trim()) found.category = body.category.trim().slice(0, 80);
  if (typeof body.material === 'string' && body.material.trim()) found.material = body.material.trim().slice(0, 120);
  if (typeof body.dimensions === 'string' && body.dimensions.trim()) found.dimensions = body.dimensions.trim().slice(0, 80);
  if (typeof body.description === 'string') found.description = body.description.trim().slice(0, 2000);
  saveStore();
  res.json({ product: found });
});

app.delete('/api/demo/products/:id', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const idx = demoProducts.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (demoProducts[idx].ownerId !== uid && req.demoUser!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }
  demoProducts.splice(idx, 1);
  saveStore();
  res.json({ ok: true });
});

// Workshop batch log persistence
app.post('/api/demo/workshop', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const record = { ...(req.body ?? {}), ownerId: uid };
  const list = demoWorkshopByUser.get(uid) ?? [];
  list.unshift(record);
  demoWorkshopByUser.set(uid, list.slice(0, 60));
  saveStore();
  res.status(201).json({ record });
});

// Certification submission & admin review persistence
app.post('/api/demo/certifications', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const uid = req.demoUser!.uid;
  const cert = {
    ...(req.body ?? {}),
    ownerId: uid,
    claimTier: 'submitted',
    status: 'submitted',
  };
  demoCertifications.unshift(cert);
  saveStore();
  res.status(201).json({ certification: cert });
});

app.patch('/api/demo/certifications/:id', requireDemoAuth, (req: DemoAuthRequest, res) => {
  if (req.demoUser!.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  const { status, artisanId } = (req.body ?? {}) as { status?: string; artisanId?: string };
  const found = demoCertifications.find((c) => c.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Certification not found.' });
    return;
  }
  const claimTier = status === 'verified' ? 'platform_verified' : 'submitted';
  found.status = status;
  found.claimTier = claimTier;
  if (artisanId) {
    const art = demoArtisans.find((a) => a.id === artisanId);
    if (art) art.verificationStatus = status;
    for (const p of demoProducts) {
      if (p.artisanId === artisanId) p.verificationStatus = status;
    }
    for (const pp of demoPassports) {
      if (pp.artisanId === artisanId) {
        pp.verificationTier = status === 'verified' ? 'platform_verified' : 'submitted';
        pp.verificationNote =
          status === 'verified'
            ? 'Platform-verified workshop documentation (demo record). Official GI certification is issued by the GI Registry.'
            : 'Updated via Cooperative Desk verification review.';
      }
    }
  }
  const log = {
    id: `LOG-${Date.now().toString().slice(-6)}`,
    actorId: req.demoUser!.uid,
    action: `CERT_${String(status || '').toUpperCase()}`,
    targetType: 'certification',
    targetId: req.params.id,
    summary: `Updated certification ${req.params.id} to ${status}`,
  };
  demoAuditLogs.unshift(log);
  saveStore();
  res.json({ certification: found, auditLog: log });
});

// Market observation persistence
app.post('/api/demo/observations', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const record = {
    ...(req.body ?? {}),
    submittedBy: req.demoUser!.uid,
    provenance: 'demo',
  };
  demoObservations.unshift(record);
  saveStore();
  res.status(201).json({ observation: record });
});

app.patch('/api/demo/observations/:id/verify', requireDemoAuth, (req: DemoAuthRequest, res) => {
  if (req.demoUser!.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  const found = demoObservations.find((o) => o.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Observation not found.' });
    return;
  }
  found.provenance = 'verified';
  saveStore();
  res.json({ observation: found });
});

// Review persistence & artisan replies
app.post('/api/demo/reviews', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const record = {
    ...(req.body ?? {}),
    authorId: req.demoUser!.uid,
    authorName: req.demoUser!.displayName,
  };
  demoReviews.unshift(record);
  saveStore();
  res.status(201).json({ review: record });
});

app.patch('/api/demo/reviews/:id/reply', requireDemoAuth, (req: DemoAuthRequest, res) => {
  const acc = req.demoUser!;
  if (acc.role !== 'artisan' && acc.role !== 'admin') {
    res.status(403).json({ error: 'Only artisans or admins can reply to reviews.' });
    return;
  }
  const { reply } = (req.body ?? {}) as { reply?: string };
  const cleanReply = typeof reply === 'string' ? reply.trim().slice(0, 800) : '';
  if (!cleanReply) {
    res.status(400).json({ error: 'Reply text cannot be empty.' });
    return;
  }
  const found = demoReviews.find((r) => r.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  found.artisanReply = cleanReply;
  found.artisanReplyAuthor = acc.displayName;
  found.artisanRepliedAt = new Date().toISOString();
  saveStore();
  res.json({ review: found });
});

// Public contact / cooperative help inquiry submission + Admin inbox
app.post('/api/demo/contact', (req, res) => {
  const { name, email, topic, message } = (req.body ?? {}) as {
    name?: string;
    email?: string;
    topic?: string;
    message?: string;
  };
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
  const cleanEmail = typeof email === 'string' ? email.trim().slice(0, 160) : '';
  const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 1500) : '';
  const allowedTopics = new Set(['bulk_order', 'artisan_onboarding', 'gi_help', 'general']);
  const cleanTopic = typeof topic === 'string' && allowedTopics.has(topic) ? topic : 'general';
  if (cleanName.length < 2 || !cleanEmail.includes('@') || cleanMessage.length < 5) {
    res.status(400).json({ error: 'Please fill in your name, a valid email, and a short message.' });
    return;
  }
  const inquiry = {
    id: `INQ-${Date.now().toString().slice(-6)}`,
    name: cleanName,
    email: cleanEmail,
    topic: cleanTopic,
    message: cleanMessage,
    createdAt: new Date().toISOString(),
    status: 'new',
  };
  demoInquiries.unshift(inquiry);
  demoInquiries = demoInquiries.slice(0, 80);
  saveStore();
  res.status(201).json({ inquiry });
});

app.patch('/api/demo/contact/:id', requireDemoAuth, (req: DemoAuthRequest, res) => {
  if (req.demoUser!.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  const found = demoInquiries.find((i) => i.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  found.status = req.body?.status === 'resolved' ? 'resolved' : 'new';
  saveStore();
  res.json({ inquiry: found });
});

// Deterministic pricing endpoint (explainable math)
app.post('/api/pricing/calculate', (req, res) => {
  try {
    const body = (req.body ?? {}) as Partial<PricingInputs>;
    const result = calculateFairPricing({
      woodCost: Number(body.woodCost ?? 0),
      lacquerCost: Number(body.lacquerCost ?? 0),
      labourHours: Number(body.labourHours ?? 0),
      labourRate: Number(body.labourRate ?? 0),
      finishingCost: Number(body.finishingCost ?? 0),
      packagingCost: Number(body.packagingCost ?? 0),
      transportCost: Number(body.transportCost ?? 0),
      overheadCost: Number(body.overheadCost ?? 0),
      wastagePct: Number(body.wastagePct ?? 0),
      quantity: Number(body.quantity ?? 1),
      desiredMarkupPct: body.desiredMarkupPct !== undefined ? Number(body.desiredMarkupPct) : undefined,
      sellingPriceOverride: body.sellingPriceOverride !== undefined ? Number(body.sellingPriceOverride) : undefined,
    });
    res.json({ result });
  } catch (error) {
    console.error('Pricing calculation failed:', error);
    res.status(400).json({ error: 'Invalid pricing inputs provided.' });
  }
});

// Server-side AI Fair Pricing Advisor using Gemini Interactions API
const aiPricingSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    summary: { type: 'string' },
    marginHealth: { type: 'string', enum: ['underpriced', 'balanced', 'premium', 'high_risk'] },
    recommendedAction: { type: 'string' },
    negotiationTip: { type: 'string' },
    suggestedDirectRetail: { type: 'number' },
    riskFlags: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'headline',
    'summary',
    'marginHealth',
    'recommendedAction',
    'negotiationTip',
    'suggestedDirectRetail',
    'riskFlags',
  ],
};

app.post('/api/pricing/ai-analyze', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server yet. Add it in your AI Studio Secrets panel to enable live AI Fair Pricing insights.',
    });
    return;
  }

  try {
    const body = (req.body ?? {}) as {
      inputs?: Partial<PricingInputs>;
      category?: string;
      lang?: 'en' | 'kn';
      benchmarkRetailAvg?: number | null;
      benchmarkWholesaleAvg?: number | null;
      productName?: string;
    };

    const rawInputs = body.inputs ?? {};
    const sanitizedInputs: PricingInputs = {
      woodCost: Math.max(0, Number(rawInputs.woodCost ?? 0)),
      lacquerCost: Math.max(0, Number(rawInputs.lacquerCost ?? 0)),
      labourHours: Math.max(0, Number(rawInputs.labourHours ?? 0)),
      labourRate: Math.max(0, Number(rawInputs.labourRate ?? 0)),
      finishingCost: Math.max(0, Number(rawInputs.finishingCost ?? 0)),
      packagingCost: Math.max(0, Number(rawInputs.packagingCost ?? 0)),
      transportCost: Math.max(0, Number(rawInputs.transportCost ?? 0)),
      overheadCost: Math.max(0, Number(rawInputs.overheadCost ?? 0)),
      wastagePct: Math.min(90, Math.max(0, Number(rawInputs.wastagePct ?? 0))),
      quantity: Math.max(1, Math.round(Number(rawInputs.quantity ?? 1))),
      desiredMarkupPct: rawInputs.desiredMarkupPct !== undefined ? Math.max(0, Number(rawInputs.desiredMarkupPct)) : 65,
      sellingPriceOverride:
        rawInputs.sellingPriceOverride !== undefined && Number(rawInputs.sellingPriceOverride) > 0
          ? Number(rawInputs.sellingPriceOverride)
          : undefined,
    };

    const metrics = calculateFairPricing(sanitizedInputs);
    const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 80) : 'Channapatna lacquerware toy';
    const langLabel = body.lang === 'kn' ? 'Kannada (ಕನ್ನಡ)' : 'English';
    const retailBench = typeof body.benchmarkRetailAvg === 'number' && Number.isFinite(body.benchmarkRetailAvg)
      ? `₹${round2(body.benchmarkRetailAvg).toFixed(2)}`
      : 'unavailable';
    const wholesaleBench = typeof body.benchmarkWholesaleAvg === 'number' && Number.isFinite(body.benchmarkWholesaleAvg)
      ? `₹${round2(body.benchmarkWholesaleAvg).toFixed(2)}`
      : 'unavailable';

    const prompt = [
      `Analyze this Channapatna GI-tagged wooden toy batch pricing for a local artisan.`,
      `Product / Category: ${body.productName ? `${String(body.productName).slice(0, 100)} (${category})` : category}`,
      `Batch Quantity: ${sanitizedInputs.quantity} units`,
      `Unit Production Cost: ₹${metrics.unitCost.toFixed(2)} (Materials: ₹${metrics.rawMaterialTotal.toFixed(2)}, Skilled Labour: ₹${metrics.labourTotal.toFixed(2)}, Finishing+Packaging+Logistics+Overhead: ₹${metrics.conversionAndLogisticsTotal.toFixed(2)}, Wastage: ₹${metrics.wastageAllowance.toFixed(2)})`,
      `Wholesale Price: ₹${metrics.wholesalePrice.toFixed(2)} (${metrics.wholesaleGrossMarginPct.toFixed(1)}% gross margin, ${metrics.wholesaleMarkupPct.toFixed(1)}% markup)`,
      `Current Retail Price: ₹${metrics.recommendedRetailPrice.toFixed(2)} (${metrics.retailGrossMarginPct.toFixed(1)}% gross margin, ${metrics.effectiveMarkupPct.toFixed(1)}% markup over cost)`,
      `Typical Middleman Artisan Payout (~48% of retail): ₹${metrics.middlemanArtisanPayout.toFixed(2)} (Direct extra gain: ₹${metrics.directEarningsGainPerUnit.toFixed(2)}/unit)`,
      `Break-even Units at Retail: ${metrics.breakEvenUnitsAtRetail} of ${sanitizedInputs.quantity}`,
      `Observed Local Benchmark Retail Avg: ${retailBench}`,
      `Observed Local Benchmark Wholesale Avg: ${wholesaleBench}`,
      `Warnings detected by calculator: ${metrics.missingDataWarnings.length ? metrics.missingDataWarnings.join(' | ') : 'None'}`,
      `Respond strictly in ${langLabel}. Keep every rupee amount formatted with two decimal places (e.g. ₹420.50). Be practical, respectful, concise, and focused on protecting the artisan's living wage.`,
    ].join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a fair-trade pricing economist specializing in GI-tagged Channapatna lacquerware wooden toys in Karnataka, India. Never confuse markup (% over cost) with gross margin (% of selling price). Always return valid JSON matching the requested schema.',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: aiPricingSchema,
      },
    });

    const outputText = (interaction.output_text ?? '').trim();

    if (!outputText) {
      res.status(502).json({ error: 'AI service returned an empty analysis. Please try again.' });
      return;
    }

    const parsed = JSON.parse(outputText) as {
      headline: string;
      summary: string;
      marginHealth: string;
      recommendedAction: string;
      negotiationTip: string;
      suggestedDirectRetail: number;
      riskFlags: string[];
    };

    res.json({
      analysis: {
        ...parsed,
        suggestedDirectRetail: round2(Number(parsed.suggestedDirectRetail) || metrics.recommendedRetailPrice),
      },
      metrics,
    });
  } catch (error) {
    console.error('AI pricing analysis failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to reach AI pricing advisor right now.';
    res.status(502).json({ error: message });
  }
});

// Health endpoint (minimal, no internal secrets)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GombeSatya server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GombeSatya server:', err);
  process.exit(1);
});
