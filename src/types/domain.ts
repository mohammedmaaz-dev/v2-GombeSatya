export type UserRole = 'customer' | 'artisan' | 'admin';
export type Language = 'en' | 'kn';
export type VerificationStatus =
  | 'not_submitted'
  | 'submitted'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'expired';
export type ClaimTier =
  | 'artisan_claim'
  | 'submitted'
  | 'platform_verified'
  | 'official_authority';
export type ObservationProvenance = 'verified' | 'manual' | 'estimated' | 'demo';
export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'crafting'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  language: Language;
  city?: string;
  authMode?: 'google' | 'demo';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ArtisanProfile {
  id: string;
  ownerId: string;
  name: string;
  nameKn?: string;
  workshopName: string;
  workshopNameKn?: string;
  location: string;
  specialisation: string;
  yearsExperience: number;
  bio: string;
  bioKn?: string;
  photoUrl?: string;
  skills?: string[];
  verificationStatus: VerificationStatus;
  giClaimNote?: string;
  isDemoData: boolean;
}

export interface Product {
  id: string;
  artisanId: string;
  ownerId: string;
  name: string;
  nameKn?: string;
  category: string;
  material: string;
  dimensions: string;
  description?: string;
  descriptionKn?: string;
  imageUrl?: string;
  sellingPrice: number;
  stock: number;
  reservedStock: number;
  isPublished: boolean;
  passportId: string;
  verificationStatus?: VerificationStatus;
  isDemoData: boolean;
}

export interface WorkshopRecord {
  id: string;
  ownerId: string;
  productId?: string;
  batchName: string;
  quantity: number;
  woodCost: number;
  lacquerCost: number;
  labourHours: number;
  labourRate: number;
  finishingCost?: number;
  packagingCost?: number;
  transportCost?: number;
  overheadCost?: number;
  wastagePct?: number;
  totalCost: number;
  unitCost: number;
  notes?: string;
}

export interface PricingScenario {
  id: string;
  ownerId: string;
  title: string;
  productId?: string;
  woodCost?: number;
  lacquerCost?: number;
  labourHours?: number;
  labourRate?: number;
  finishingCost?: number;
  packagingCost?: number;
  transportCost?: number;
  overheadCost?: number;
  wastagePct?: number;
  quantity: number;
  desiredMarkupPct?: number;
  sellingPrice: number;
  unitCost: number;
  grossMarginPct: number;
}

export interface MarketObservation {
  id: string;
  productName: string;
  category: string;
  material: string;
  dimensions?: string;
  observedPrice: number;
  priceType: 'wholesale' | 'retail';
  location: string;
  observationDate: string;
  source: string;
  provenance: ObservationProvenance;
  submittedBy: string;
}

export interface CertificationRecord {
  id: string;
  ownerId: string;
  artisanId: string;
  docType: string;
  title: string;
  issuer?: string;
  referenceCode?: string;
  claimTier: ClaimTier;
  status: VerificationStatus;
  expiryDate?: string;
  notes?: string;
}

export interface CraftPassport {
  passportId: string;
  ownerId: string;
  productId: string;
  artisanId: string;
  productName: string;
  artisanName: string;
  workshopName: string;
  origin: string;
  material: string;
  dimensions?: string;
  craftTechnique?: string;
  verificationTier: ClaimTier;
  verificationNote?: string;
  isDemoData: boolean;
}

export interface OrderItem {
  productId: string;
  productName: string;
  artisanId: string;
  artisanName: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  shippingCity: string;
  shippingAddress?: string;
  paymentMethodLabel?: string;
  promoCode?: string;
  discountAmount?: number;
  shippingFee?: number;
  artisanOwnerIds: string[];
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  isSimulated: boolean;
  createdAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  artisanId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  artisanReply?: string;
  artisanReplyAuthor?: string;
  artisanRepliedAt?: unknown;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  topic: 'bulk_order' | 'artisan_onboarding' | 'gi_help' | 'general';
  message: string;
  createdAt: string;
  status: 'new' | 'resolved';
}

export interface KnowledgeArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  titleKn: string;
  summary: string;
  summaryKn: string;
  content: string;
  contentKn: string;
  sourceAttribution: string;
  tags: string[];
  imageUrl?: string;
}

export interface ArtisanScheme {
  id: string;
  title: string;
  titleKn: string;
  category: string;
  description: string;
  descriptionKn: string;
  eligibility: string;
  benefits: string;
  applicationProcess: string;
  officialSource: string;
  officialUrl: string;
  deadline: string;
  lastVerified: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}

export type AppView =
  | 'home'
  | 'welcome'
  | 'marketplace'
  | 'artisans'
  | 'storefront'
  | 'product'
  | 'passport'
  | 'knowledge'
  | 'schemes'
  | 'workspace'
  | 'pricing'
  | 'market'
  | 'certifications'
  | 'orders'
  | 'wishlist'
  | 'admin'
  | 'contact'
  | 'gombesaathi';
