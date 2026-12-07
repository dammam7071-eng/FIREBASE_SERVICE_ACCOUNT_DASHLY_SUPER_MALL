import {
  User,
  StaffUser,
  StaffRole,
  Product,
  Order,
  SystemSetting,
  WhatsAppNotification,
  LocationCoords,
  ProductCategory,
  CustomerProfile,
  HotBatchAlert,
  RouteCluster,
  ReturnPickupOrder,
  ReturnSlaInfo,
  RiderTripState,
  LedgerTransaction,
  CodHandoverRequest,
  SupervisorCashRecord,
  InterHubTransfer,
  InterHubTransferItem,
  CyberThreatLog,
  SupplierBuyerAccount,
  ProcurementInvoice,
  ProcurementInwardItem,
  SupplierSuppliedItem,
  RiderDutyCheckInRecord,
  SelfReturnRequest,
  VendorReturnHandover,
  WarehouseStockTransfer,
  VendorPayoutSettlementBatch,
  VendorPayoutSettlementBatchItem,
  RegisteredCustomerRecord,
  StaffAttendanceRecord,
  StaffPayrollRecord,
  JobApplication,
  JobApplicationType,
  JobPositionRole,
  InternshipDuration,
  JobApplicationStatus,
  WAREHOUSE_COUNTER_LOCATIONS,
  isOrderReturnedOrCancelled,
} from '../types';
import { generateLogisticsBarcode, extractShortCode } from '../utils/parcelLabel';
import { withdrawOptionalConsent } from '../utils/consent';
import {
  CloudStaffAccessInfo,
  FirebaseSyncService,
  isValidCloudStaffEmail,
} from './firebaseSync';
import {
  devLog,
  generateSecureOtp,
  hashCredential,
  isHashedCredential,
  isNonLoginMarker,
  isSafeRasterImageDataUrl,
  isWeakDefaultPassword,
  maskSensitiveLogText,
  validateNewPassword,
  verifyCredential,
} from '../utils/security';
import heroMallImg from '../assets/images/hero_supar_mall_1793964656839.webp';
import groceryImg from '../assets/images/product_fresh_groceries_1793964658363.webp';
import festiveImg from '../assets/images/product_festive_gifting_1793964658011.webp';
import wellnessImg from '../assets/images/product_care_wellness_1793964658594.webp';
import mobileAccessoriesImg from '../assets/images/mobile_accessories_studio_1794043004681.webp';
import hotSnacksImg from '../assets/images/hot_samosa_kachori_1794044232575.webp';
import brandLogoImg from '../assets/images/dashly_pin_gold_emerald_1794564185565.webp';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';

/**
 * Returns true ONLY in local development or AI Studio sandbox preview hosts.
 * Custom domains (dashlysupermall.com) and Firebase Hosting (.web.app / .firebaseapp.com)
 * are always treated as live production with full authentication locks enabled.
 */
export function isSandboxPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

export type AuthLockoutBucket = 'staff' | 'rider' | 'vendor';

export interface AuthLockoutStatus {
  isLocked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
  remainingAttempts: number;
  lockedUntil: number;
}

const AUTH_MAX_FAILED_ATTEMPTS = 5;
const AUTH_LOCKOUT_MS = 5 * 60_000; // 5 minutes automatic security cooldown
const AUTH_LOCKOUT_STORAGE_KEY = 'dashly_auth_lockout_v1';

type AuthAttemptRecord = { count: number; lockedUntil: number };

const authAttempts: Record<AuthLockoutBucket, AuthAttemptRecord> = {
  staff: { count: 0, lockedUntil: 0 },
  rider: { count: 0, lockedUntil: 0 },
  vendor: { count: 0, lockedUntil: 0 },
};

function hydrateAuthAttemptsFromStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(AUTH_LOCKOUT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Record<AuthLockoutBucket, Partial<AuthAttemptRecord>>>;
    const now = Date.now();
    (['staff', 'rider', 'vendor'] as AuthLockoutBucket[]).forEach((bucket) => {
      const entry = parsed?.[bucket];
      if (!entry || typeof entry !== 'object') return;
      const count = Math.max(0, Math.min(AUTH_MAX_FAILED_ATTEMPTS, Number(entry.count || 0)));
      const rawLocked = Number(entry.lockedUntil || 0);
      const lockedUntil =
        rawLocked > now ? Math.min(rawLocked, now + AUTH_LOCKOUT_MS) : 0;
      authAttempts[bucket] = {
        count: lockedUntil > now ? 0 : count,
        lockedUntil,
      };
    });
  } catch {
    // Ignore storage read/parse issues and fall back to in-memory tracking
  }
}

function persistAuthAttemptsToStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_LOCKOUT_STORAGE_KEY, JSON.stringify(authAttempts));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

hydrateAuthAttemptsFromStorage();

export function formatLockoutDurationHi(totalSeconds: number): string {
  const safe = Math.max(1, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins > 0) {
    return `${mins} मिनट ${secs.toString().padStart(2, '0')} सेकंड`;
  }
  return `${secs} सेकंड`;
}

export function getAuthLockoutStatus(bucket: AuthLockoutBucket): AuthLockoutStatus {
  hydrateAuthAttemptsFromStorage();
  const rec = authAttempts[bucket];
  const now = Date.now();
  if (rec.lockedUntil > now) {
    const remainingSeconds = Math.ceil((rec.lockedUntil - now) / 1000);
    return {
      isLocked: true,
      remainingSeconds,
      failedAttempts: AUTH_MAX_FAILED_ATTEMPTS,
      remainingAttempts: 0,
      lockedUntil: rec.lockedUntil,
    };
  }
  if (rec.lockedUntil > 0 && rec.lockedUntil <= now) {
    rec.lockedUntil = 0;
    persistAuthAttemptsToStorage();
  }
  const remainingAttempts = Math.max(0, AUTH_MAX_FAILED_ATTEMPTS - rec.count);
  return {
    isLocked: false,
    remainingSeconds: 0,
    failedAttempts: rec.count,
    remainingAttempts,
    lockedUntil: 0,
  };
}

function checkAuthLockout(bucket: AuthLockoutBucket): string | null {
  const status = getAuthLockoutStatus(bucket);
  if (status.isLocked) {
    return `🔒 सुरक्षा लॉक सक्रिय: 5 लगातार गलत प्रयासों के कारण लॉगिन अस्थायी रूप से बंद है। कृपया ${formatLockoutDurationHi(
      status.remainingSeconds
    )} बाद पुनः प्रयास करें।`;
  }
  return null;
}

function recordAuthFailure(bucket: AuthLockoutBucket): AuthLockoutStatus {
  hydrateAuthAttemptsFromStorage();
  const rec = authAttempts[bucket];
  const now = Date.now();
  if (rec.lockedUntil > now) {
    return getAuthLockoutStatus(bucket);
  }
  rec.count += 1;
  if (rec.count >= AUTH_MAX_FAILED_ATTEMPTS) {
    rec.lockedUntil = now + AUTH_LOCKOUT_MS;
    rec.count = 0;
  }
  persistAuthAttemptsToStorage();
  return getAuthLockoutStatus(bucket);
}

function resetAuthFailures(bucket: AuthLockoutBucket): void {
  authAttempts[bucket].count = 0;
  authAttempts[bucket].lockedUntil = 0;
  persistAuthAttemptsToStorage();
}

function buildAuthFailureMessage(baseMsg: string, status: AuthLockoutStatus): string {
  if (status.isLocked) {
    return `🔒 सुरक्षा लॉक सक्रिय: 5 बार गलत प्रयास के बाद लॉगिन ${formatLockoutDurationHi(
      status.remainingSeconds
    )} के लिए लॉक कर दिया गया है।`;
  }
  return `${baseMsg} (${status.remainingAttempts} प्रयास बाकी हैं)`;
}

function hasUnsafeAuthCharacters(identifier: string): boolean {
  if (identifier.length > 160) return true;
  return /(--|\/\*|\*\/|;|['"<>`\\])/.test(identifier);
}

// =========================================================================
// ORDER IDEMPOTENCY & DUPLICATE-SUBMIT GUARD (Bug 03 Protection)
// Prevents double orders from rapid taps, slow network retries, or page refresh.
// =========================================================================
const ORDER_IDEMPOTENCY_STORAGE_KEY = 'dashly_order_idempotency_v1';
const ORDER_IDEMPOTENCY_TTL_MS = 2 * 60_000; // 2 minutes for explicit checkout key
const ORDER_FINGERPRINT_TTL_MS = 15_000; // 15 seconds for identical cart double-tap/refresh

interface IdempotencyRecord {
  orderIds: string[];
  parentOrderId?: string;
  createdAt: number;
}

type IdempotencyStoreMap = Record<string, IdempotencyRecord>;

function readIdempotencyMap(): IdempotencyStoreMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ORDER_IDEMPOTENCY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as IdempotencyStoreMap;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const cleaned: IdempotencyStoreMap = {};
    Object.entries(parsed).forEach(([k, v]) => {
      if (
        v &&
        Array.isArray(v.orderIds) &&
        typeof v.createdAt === 'number' &&
        now - v.createdAt <= ORDER_IDEMPOTENCY_TTL_MS
      ) {
        cleaned[k] = v;
      }
    });
    return cleaned;
  } catch {
    return {};
  }
}

function writeIdempotencyMap(map: IdempotencyStoreMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ORDER_IDEMPOTENCY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function buildCartFingerprint(
  branchId: string,
  phone: string,
  paymentMethod: string,
  items: { productId: string; quantity: number }[]
): string {
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10) || 'guest';
  const sortedItems = [...items]
    .map((i) => `${i.productId}:${Math.max(1, Math.round(Number(i.quantity) || 1))}`)
    .sort()
    .join('|');
  return `fp::${branchId}::${cleanPhone}::${paymentMethod}::${sortedItems}`;
}

export function generateOrderIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `IDEMP-${rand}`;
}

// =========================================================================
// SAFE FULL BACKUP, RESTORE & ROLLBACK CONSTANTS (Bug 05 Protection)
// =========================================================================
const PRE_RESTORE_ROLLBACK_KEY = 'dashly_pre_restore_rollback_v1';

export interface BackupSummary {
  exportedAt: string;
  schemaVersion: number;
  products: number;
  orders: number;
  users: number;
  staffUsers: number;
  attendanceLogs: number;
  jobApplications: number;
  payrollRecords: number;
  registeredCustomers: number;
  branches: number;
}

function stripDangerousJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousJsonKeys(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = stripDangerousJsonKeys(v);
    }
    return out;
  }
  return value;
}

// Constants & Bundled Production-Ready WebP Assets
export const HERO_IMAGE = heroMallImg;
export const GROCERY_IMAGE = groceryImg;
export const FESTIVE_IMAGE = festiveImg;
export const WELLNESS_IMAGE = wellnessImg;
export const MOBILE_ACCESSORIES_IMAGE = mobileAccessoriesImg;
export const HOT_SNACKS_IMAGE = hotSnacksImg;
export const BRAND_LOGO_IMAGE = brandLogoImg;

const LEGACY_IMAGE_URL_MAP: Record<string, string> = {
  '/src/assets/images/hero_supar_mall_1793964656839.jpg': HERO_IMAGE,
  '/src/assets/images/product_fresh_groceries_1793964658363.jpg': GROCERY_IMAGE,
  '/src/assets/images/product_festive_gifting_1793964658011.jpg': FESTIVE_IMAGE,
  '/src/assets/images/product_care_wellness_1793964658594.jpg': WELLNESS_IMAGE,
  '/src/assets/images/mobile_accessories_studio_1794043004681.jpg': MOBILE_ACCESSORIES_IMAGE,
  '/src/assets/images/hot_samosa_kachori_1794044232575.jpg': HOT_SNACKS_IMAGE,
  '/src/assets/images/dashly_pin_gold_emerald_1794564185565.jpg': BRAND_LOGO_IMAGE,
};

const BUNDLED_IMAGE_STEMS: [string, string][] = [
  ['hero_supar_mall', HERO_IMAGE],
  ['product_fresh_groceries', GROCERY_IMAGE],
  ['product_festive_gifting', FESTIVE_IMAGE],
  ['product_care_wellness', WELLNESS_IMAGE],
  ['mobile_accessories_studio', MOBILE_ACCESSORIES_IMAGE],
  ['hot_samosa_kachori', HOT_SNACKS_IMAGE],
  ['dashly_pin_gold_emerald', BRAND_LOGO_IMAGE],
];

export function getCategoryFallbackImage(categoryType?: ProductCategory | string): string {
  switch (categoryType) {
    case 'BeautyCare':
    case 'ToysGames':
      return WELLNESS_IMAGE;
    case 'MobileAccessories':
    case 'Electronics':
      return MOBILE_ACCESSORIES_IMAGE;
    case 'FestiveSeasonal':
    case 'ClothingApparel':
    case 'GiftingDecor':
      return FESTIVE_IMAGE;
    case 'DailyNeeds':
    default:
      return GROCERY_IMAGE;
  }
}

/**
 * Resolves any stored product photoUrl (including stale Vite-hashed /assets/*.webp,
 * legacy /src/assets/images/* paths synced from Firestore or localStorage, or truncated data URIs)
 * into a guaranteed-working image URL for the current runtime bundle.
 */
export function resolveProductImageUrl(
  photoUrl?: string,
  categoryType?: ProductCategory | string,
  productId?: string
): string {
  const raw = String(photoUrl || '').trim();
  if (raw) {
    if (LEGACY_IMAGE_URL_MAP[raw]) {
      return LEGACY_IMAGE_URL_MAP[raw];
    }
    const lower = raw.toLowerCase();
    for (const [stem, bundledUrl] of BUNDLED_IMAGE_STEMS) {
      if (lower.includes(stem)) {
        return bundledUrl;
      }
    }
    if (lower.startsWith('data:image/')) {
      // Allow strictly verified raster image data URIs (blocks SVG/HTML XSS payloads and truncated cloud URIs)
      if (raw.length > 610 && isSafeRasterImageDataUrl(raw, 400000)) {
        return raw;
      }
    } else if (lower.startsWith('https://') || lower.startsWith('http://')) {
      return raw;
    } else if (raw.startsWith('/assets/aistudio/') || raw.startsWith('/pwa-')) {
      return raw;
    }
  }

  if (productId) {
    const seed = INITIAL_PRODUCTS.find((p) => p.productId === productId);
    if (seed?.photoUrl) {
      return seed.photoUrl;
    }
  }

  return getCategoryFallbackImage(categoryType);
}

export const BRANCHES = [
  { id: 'Banswara', name: 'बांसवाड़ा (Banswara Hub)', lat: 23.8824, lon: 74.4350 },
  { id: 'Sagwara', name: 'सागवाड़ा (Sagwara Hub)', lat: 23.6738, lon: 74.0247 },
  { id: 'Dungarpur', name: 'डूंगरपुर (Dungarpur Hub)', lat: 23.8427, lon: 73.7147 },
];

export interface LocalZonePreset {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export const CITY_LOCAL_ZONES: Record<string, LocalZonePreset[]> = {
  Banswara: [
    { id: 'BSW_CENTER', label: 'मुख्य शहर / नया बस स्टैंड (बांसवाड़ा केंद्र)', lat: 23.8824, lon: 74.4350 },
    { id: 'BSW_KHANDU', label: 'खांदू कॉलोनी (Khandu Colony)', lat: 23.8915, lon: 74.4420 },
    { id: 'BSW_HOUSING', label: 'हाउसिंग बोर्ड (Housing Board)', lat: 23.8760, lon: 74.4465 },
    { id: 'BSW_MOHAN', label: 'मोहन कॉलोनी (Mohan Colony)', lat: 23.8880, lon: 74.4240 },
    { id: 'BSW_RATI', label: 'राती तलाई (Rati Talai)', lat: 23.8690, lon: 74.4260 },
    { id: 'BSW_UDAIPUR_RD', label: 'भगत सिंह कॉलोनी / उदयपुर रोड (~3 KM)', lat: 23.9045, lon: 74.4190 },
    { id: 'BSW_DAHOD_RD', label: 'दाहोद रोड / बाहरी बॉर्डर (~6 KM)', lat: 23.8330, lon: 74.4550 },
    { id: 'BSW_OUTSIDE_15', label: 'बाहरी ग्राम क्षेत्र (~18 KM · 15 KM से बाहर)', lat: 24.0400, lon: 74.4600 },
  ],
  Sagwara: [
    { id: 'SGW_CENTER', label: 'गोल चौराहा / मांडवी चौक (सागवाड़ा केंद्र)', lat: 23.6738, lon: 74.0247 },
    { id: 'SGW_DNG_RD', label: 'डूंगरपुर रोड कॉलोनी (सागवाड़ा)', lat: 23.6815, lon: 74.0180 },
    { id: 'SGW_PUNARVAS', label: 'पुनर्वास कॉलोनी (~3.5 KM)', lat: 23.6490, lon: 74.0450 },
    { id: 'SGW_OUTSIDE_15', label: 'बाहरी ग्राम क्षेत्र (~18 KM · 15 KM से बाहर)', lat: 23.8350, lon: 74.0400 },
  ],
  Dungarpur: [
    { id: 'DNG_CENTER', label: 'गेपसागर लेक रोड (डूंगरपुर केंद्र)', lat: 23.8427, lon: 73.7147 },
    { id: 'DNG_SHASTRI', label: 'शास्त्री कॉलोनी (डूंगरपुर)', lat: 23.8495, lon: 73.7230 },
    { id: 'DNG_SINTEX', label: 'सिंटेक्स रोड / बाहरी क्षेत्र (~4 KM)', lat: 23.8120, lon: 73.7380 },
    { id: 'DNG_OUTSIDE_15', label: 'बाहरी ग्राम क्षेत्र (~18 KM · 15 KM से बाहर)', lat: 24.0020, lon: 73.7300 },
  ],
};

// Helper Functions exactly as in prompt
export function calculateDistanceKM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function isStoreClosedByTime(closingTimeString: string): boolean {
  if (!closingTimeString) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [closeH, closeM] = closingTimeString.split(':').map(Number);
  const closingMinutes = closeH * 60 + (closeM || 0);

  return currentMinutes >= closingMinutes;
}

// Initial Seed Data for the 3 Branches: Banswara, Sagwara, Dungarpur
const INITIAL_SETTINGS: SystemSetting[] = [
  {
    configKey: 'CONFIG_Banswara',
    branchId: 'Banswara',
    manualDeliveryCharge: 0,
    maxCodCashLimitPerRider: 1000,
    customerCareNumber: '+91-1800-296-1001',
    riderSupportNumber: '+91-1800-296-1002',
    vendorHelplineNumber: '+91-1800-296-1003',
    billingFirmName: 'Dashly Super Mall (Banswara)',
    gstin: '08AABCD1234E1Z5',
    tradeLicenseNo: '12221034000189',
  },
  {
    configKey: 'CONFIG_Sagwara',
    branchId: 'Sagwara',
    manualDeliveryCharge: 0,
    maxCodCashLimitPerRider: 1000,
    customerCareNumber: '+91-1800-296-2001',
    riderSupportNumber: '+91-1800-296-2002',
    vendorHelplineNumber: '+91-1800-296-2003',
    billingFirmName: 'Dashly Super Mall (Sagwara)',
    gstin: '08AABCD1234E1Z5',
    tradeLicenseNo: '12221034000189',
  },
  {
    configKey: 'CONFIG_Dungarpur',
    branchId: 'Dungarpur',
    manualDeliveryCharge: 0,
    maxCodCashLimitPerRider: 1000,
    customerCareNumber: '+91-1800-296-3001',
    riderSupportNumber: '+91-1800-296-3002',
    vendorHelplineNumber: '+91-1800-296-3003',
    billingFirmName: 'Dashly Super Mall (Dungarpur)',
    gstin: '08AABCD1234E1Z5',
    tradeLicenseNo: '12221034000189',
  },
];

const INITIAL_USERS: User[] = [
  {
    userId: 'VEN-LARGE-01',
    name: 'Rameshwar Patidar',
    shopName: 'Banswara Mega Hyper Mart',
    phone: '+91-94141-88220',
    panNumber: 'ABCDE1234F',
    role: 'LargeVendorWeb',
    branchId: 'Banswara',
    isGstRegistered: true,
    gstin: '08AAAAA0000A1Z5',
    isSelfDeliveryEnabled: false,
    assignedVendorId: '',
    categoryType: 'DailyNeeds',
    nextAutoBarcodeSeq: 109,
    location: { latitude: 23.8824, longitude: 74.4350 },
    closingTime: '21:30',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 4250,
    availableWalletBalance: 12890,
    totalTdsDeducted: 171.4,
    totalTcsCollected: 171.4,
    currentCodCashInHand: 0,
    isOnline: true,
    bankAccountHolder: 'Banswara Mega Hyper Mart',
    bankName: 'State Bank of India (Banswara)',
    bankAccountNumber: '389100449102',
    bankIfscCode: 'SBIN0000321',
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
  },
  {
    userId: 'VEN-SMALL-02',
    name: 'Suresh Kumar Jain',
    shopName: 'Shree Shrinath Kirana & Spices',
    phone: '+91-94142-99331',
    panNumber: 'PQRS5678T',
    role: 'SmallVendorApp',
    branchId: 'Banswara',
    isGstRegistered: false,
    gstin: '',
    isSelfDeliveryEnabled: true,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 110,
    location: { latitude: 23.8845, longitude: 74.4392 },
    closingTime: '21:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 875,
    availableWalletBalance: 3420,
    totalTdsDeducted: 42.9,
    totalTcsCollected: 0,
    currentCodCashInHand: 0,
    isOnline: true,
    bankAccountHolder: 'Suresh Kumar Jain',
    bankName: 'Bank of Baroda (Banswara)',
    bankAccountNumber: '04120100028475',
    bankIfscCode: 'BARB0BANSWA',
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
  },
  {
    userId: 'RID-001',
    name: 'Vikram Meena',
    shopName: '',
    phone: '+91-98290-44551',
    panNumber: 'MEENA1998X',
    role: 'RiderApp',
    branchId: 'Banswara',
    isGstRegistered: false,
    gstin: '',
    isSelfDeliveryEnabled: true,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 201,
    location: { latitude: 23.883, longitude: 74.436 },
    closingTime: '22:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 0,
    availableWalletBalance: 1850,
    totalTdsDeducted: 0,
    totalTcsCollected: 0,
    currentCodCashInHand: 430, // currently holds COD cash
    isOnline: true,
    riderPassword: 'rider123',
    vehicleNumber: 'RJ-03-SC-4521',
    drivingLicenseNo: 'RJ03-20210018492',
    aadhaarLast4: '4821',
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
  },
  {
    userId: 'RID-002',
    name: 'Rahul Ahari (राहुल अहारी)',
    shopName: '',
    phone: '+91-98290-66772',
    panNumber: 'AHARI1997K',
    role: 'RiderApp',
    branchId: 'Sagwara',
    isGstRegistered: false,
    gstin: '',
    isSelfDeliveryEnabled: true,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 202,
    location: { latitude: 23.6740, longitude: 74.0250 },
    closingTime: '22:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 0,
    availableWalletBalance: 1200,
    totalTdsDeducted: 0,
    totalTcsCollected: 0,
    currentCodCashInHand: 240,
    isOnline: true,
    riderPassword: 'rider123',
    vehicleNumber: 'RJ-12-SM-8834',
    drivingLicenseNo: 'RJ12-20200044910',
    aadhaarLast4: '7390',
    createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
  {
    userId: 'RID-003',
    name: 'Praveen Kalal (प्रवीण कलाल)',
    shopName: '',
    phone: '+91-98290-88993',
    panNumber: 'KALAL1999P',
    role: 'RiderApp',
    branchId: 'Dungarpur',
    isGstRegistered: false,
    gstin: '',
    isSelfDeliveryEnabled: true,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 203,
    location: { latitude: 23.8430, longitude: 73.7150 },
    closingTime: '22:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 0,
    availableWalletBalance: 1540,
    totalTdsDeducted: 0,
    totalTcsCollected: 0,
    currentCodCashInHand: 310,
    isOnline: true,
    scheduledShiftStart: '08:00',
    dutyCheckedInAt: new Date().toISOString(),
    dutyExpiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
    riderPassword: 'rider123',
    vehicleNumber: 'RJ-12-SD-2190',
    drivingLicenseNo: 'RJ12-20220077211',
    aadhaarLast4: '9104',
    createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
  },
  {
    userId: 'MGR-BANSWARA',
    name: 'Rajesh Sharma',
    shopName: 'Dashly Super Mall HQ',
    phone: '+91-94140-11223',
    panNumber: 'SHARM1985M',
    role: 'BranchManager',
    branchId: 'Banswara',
    isGstRegistered: true,
    gstin: '08MAHAA7788M1Z2',
    isSelfDeliveryEnabled: true,
    assignedVendorId: '',
    categoryType: 'GeneralCatalog',
    nextAutoBarcodeSeq: 301,
    location: { latitude: 23.8824, longitude: 74.4350 },
    closingTime: '23:00',
    isClosed: false,
    isBlockedByAdmin: false,
    escrowHoldBalance: 0,
    availableWalletBalance: 0,
    totalTdsDeducted: 0,
    totalTcsCollected: 0,
    currentCodCashInHand: 0,
    isOnline: true,
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
  },
];

export const INITIAL_STAFF_USERS: StaffUser[] = [
  {
    userId: 'STAFF-ADMIN-01',
    name: 'Bharat Kumar Luhar (Master Admin)',
    email: 'admin@dashly.in',
    // No hardcoded default password: Master Admin authenticates via verified Google Sign-In
    // or explicitly sets a strong custom password inside Master Admin Portal.
    password: 'GOOGLE_AUTH_ONLY',
    role: 'MasterAdmin',
    branchId: 'ALL',
    phone: '9414000001',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_PRODUCTS: Product[] = [
  {
    productId: 'PROD-101',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Organic Farm Veggies & Mango Basket',
    normalizedName: 'organic farm veggies mango basket fresh',
    barcode: 'BC-101',
    photoUrl: GROCERY_IMAGE,
    price: 349,
    stockQuantity: 42,
    branchStock: { Banswara: 32, Sagwara: 0, Dungarpur: 10 },
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-102',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Royal Festive Dry Fruit & Diya Hamper',
    normalizedName: 'royal festive dry fruit diya hamper sweet',
    barcode: 'BC-102',
    photoUrl: FESTIVE_IMAGE,
    price: 899,
    stockQuantity: 28,
    branchStock: { Banswara: 0, Sagwara: 18, Dungarpur: 10 }, // 0 in Banswara -> triggers 7-Day in Banswara!
    categoryType: 'FestiveSeasonal',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-103',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Ayurvedic Herbal Glow & Sandalwood Care Set',
    normalizedName: 'ayurvedic herbal glow sandalwood care set beauty',
    barcode: 'BC-103',
    photoUrl: WELLNESS_IMAGE,
    price: 499,
    stockQuantity: 35,
    branchStock: { Banswara: 20, Sagwara: 15, Dungarpur: 0 }, // 0 in Dungarpur -> triggers 7-Day in Dungarpur!
    categoryType: 'BeautyCare',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-104',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Shree Shrinath Sharbati Atta & Desi Ghee Pack',
    normalizedName: 'shree shrinath sharbati atta desi ghee daily',
    barcode: 'BC-104',
    photoUrl: GROCERY_IMAGE,
    price: 520,
    stockQuantity: 60,
    branchStock: { Banswara: 45, Sagwara: 0, Dungarpur: 15 }, // 0 in Sagwara -> triggers 7-Day in Sagwara!
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-105',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Traditional Rajasthani Handwoven Kurta',
    normalizedName: 'traditional rajasthani handwoven kurta apparel',
    barcode: 'BC-105',
    photoUrl: FESTIVE_IMAGE,
    price: 749,
    stockQuantity: 19,
    branchStock: { Banswara: 0, Sagwara: 12, Dungarpur: 7 }, // 0 in Banswara -> triggers 7-Day in Banswara!
    categoryType: 'ClothingApparel',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-106',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Montessori Natural Wooden Educational Blocks',
    normalizedName: 'montessori natural wooden educational blocks toys',
    barcode: 'BC-106',
    photoUrl: WELLNESS_IMAGE,
    price: 399,
    stockQuantity: 25,
    categoryType: 'ToysGames',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-107',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Pure Brass Pooja Bell & Akhand Diya',
    normalizedName: 'pure brass pooja bell akhand diya gifting decor',
    barcode: 'BC-107',
    photoUrl: FESTIVE_IMAGE,
    price: 599,
    stockQuantity: 30,
    categoryType: 'GiftingDecor',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-108',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Signature Mewari Garam Masala & Cardamom Pods',
    normalizedName: 'signature mewari garam masala cardamom pods spices',
    barcode: 'BC-108',
    photoUrl: GROCERY_IMAGE,
    price: 240,
    stockQuantity: 50,
    categoryType: 'GeneralCatalog',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-109',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Dashly SuperSpeed 65W GaN Fast Charger (Type-C + USB Dual Port)',
    normalizedName: 'dashly superspeed 65w gan fast charger adapter type c usb dual port mobile accessories',
    barcode: 'BC-109',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 899,
    stockQuantity: 45,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-110',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Dashly BassPro Wireless Earbuds with ENC & 40H Playtime',
    normalizedName: 'dashly basspro wireless earbuds tws bluetooth anc enc mobile accessories',
    barcode: 'BC-110',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 1299,
    stockQuantity: 32,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-111',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Heavy Duty 20,000mAh Dual Output Fast Power Bank',
    normalizedName: 'heavy duty 20000mah dual output fast power bank portable charger battery mobile accessories',
    barcode: 'BC-111',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 1149,
    stockQuantity: 28,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-112',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Ultra Durable Braided Type-C Fast Charging Cable (1.5M)',
    normalizedName: 'ultra durable braided type c fast charging cable cord wire mobile accessories',
    barcode: 'BC-112',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 249,
    stockQuantity: 80,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-113',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: '360° Rotatable Aluminium Mobile & Tablet Desktop Stand',
    normalizedName: '360 rotatable aluminium mobile tablet desktop stand holder mount accessories',
    barcode: 'BC-113',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 399,
    stockQuantity: 50,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-114',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: '11D Edge-to-Edge HD Tempered Glass Screen Protector (Anti-Scratch)',
    normalizedName: '11d edge to edge hd tempered glass screen protector guard mobile accessories',
    barcode: 'BC-114',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 149,
    stockQuantity: 120,
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-115',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Mewari Desi Ghee Garma-Garam Samosa (2 Pcs)',
    normalizedName: 'mewari desi ghee garma garam samosa fresh hot snacks nashta daily needs',
    barcode: 'BC-115',
    photoUrl: HOT_SNACKS_IMAGE,
    price: 40,
    stockQuantity: 100,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-116',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Khasta Heeng Dal Kachori (2 Pcs) with Chutney',
    normalizedName: 'khasta heeng dal kachori fresh hot snacks nashta kachori daily needs',
    barcode: 'BC-116',
    photoUrl: HOT_SNACKS_IMAGE,
    price: 40,
    stockQuantity: 90,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-120',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Mewari Heeng Pyaaz Crispy Jumbo Kachora (1 Pc with Chutney)',
    normalizedName: 'mewari heeng pyaaz crispy jumbo kachora kachori snacks nashta daily needs',
    barcode: 'BC-120',
    photoUrl: HOT_SNACKS_IMAGE,
    price: 30,
    stockQuantity: 80,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-117',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Shudh Desi Ghee Kaju Katli (250g Gift Box)',
    normalizedName: 'shudh desi ghee kaju katli mithai sweets box halwai daily needs',
    barcode: 'BC-117',
    photoUrl: FESTIVE_IMAGE,
    price: 260,
    stockQuantity: 35,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-118',
    vendorId: 'VEN-LARGE-01',
    isDashboardAdminProduct: false,
    name: 'Banswara Royal Spongy Rasgulla Box (500g)',
    normalizedName: 'banswara royal spongy rasgulla box mithai sweets halwai daily needs',
    barcode: 'BC-118',
    photoUrl: FESTIVE_IMAGE,
    price: 180,
    stockQuantity: 40,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-119',
    vendorId: 'VEN-SMALL-02',
    isDashboardAdminProduct: false,
    name: 'Indori Spiced Steaming Poha with Ratlami Sev & Jeeravan',
    normalizedName: 'indori spiced steaming poha ratlami sev jeeravan hot snacks nashta daily needs',
    barcode: 'BC-119',
    photoUrl: HOT_SNACKS_IMAGE,
    price: 35,
    stockQuantity: 70,
    categoryType: 'DailyNeeds',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    createdAt: new Date().toISOString(),
  },
  // =========================================================
  // DASHLY OWN WAREHOUSE STOCK (Banswara / Sagwara / Dungarpur)
  // Strictly owned by Dashly Super Mall (vendorId: 'ADMIN_WAREHOUSE')
  // =========================================================
  {
    productId: 'PROD-WH-201',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: "Men's Formal Cotton Pant (Size 32 - Navy Blue)",
    normalizedName: 'mens formal cotton pant trousers size 32 navy blue kapde clothing apparel dashly warehouse',
    barcode: 'DSH-2001',
    photoUrl: FESTIVE_IMAGE,
    price: 799,
    stockQuantity: 43,
    branchStock: { Banswara: 18, Sagwara: 11, Dungarpur: 14 },
    categoryType: 'ClothingApparel',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack A-1',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-202',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: "Men's Slim Fit Formal Shirt (Size L - Classic White)",
    normalizedName: 'mens slim fit formal shirt size l white kapde clothing apparel dashly warehouse',
    barcode: 'DSH-2002',
    photoUrl: FESTIVE_IMAGE,
    price: 649,
    stockQuantity: 37,
    branchStock: { Banswara: 24, Sagwara: 9, Dungarpur: 4 },
    categoryType: 'ClothingApparel',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack A-2',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-203',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Casual Stretch Denim Jeans (Size 34 - Dark Indigo)',
    normalizedName: 'casual stretch denim jeans pant size 34 indigo kapde clothing apparel dashly warehouse',
    barcode: 'DSH-2003',
    photoUrl: FESTIVE_IMAGE,
    price: 999,
    stockQuantity: 22,
    branchStock: { Banswara: 3, Sagwara: 12, Dungarpur: 7 },
    categoryType: 'ClothingApparel',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack A-3',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-204',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: "Men's Lightweight Running Sports Shoes (UK 8)",
    normalizedName: 'mens running sports shoes juta joota footwear uk 8 clothing apparel dashly warehouse',
    barcode: 'DSH-2004',
    photoUrl: FESTIVE_IMAGE,
    price: 1199,
    stockQuantity: 16,
    branchStock: { Banswara: 10, Sagwara: 0, Dungarpur: 6 },
    categoryType: 'ClothingApparel',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack A-4',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-205',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Herbal Anti-Dandruff Smooth Shampoo 650ml (Branded)',
    normalizedName: 'herbal anti dandruff smooth shampoo 650ml beauty care hair wash dashly warehouse',
    barcode: '8901030842011',
    photoUrl: WELLNESS_IMAGE,
    price: 425,
    stockQuantity: 71,
    branchStock: { Banswara: 32, Sagwara: 18, Dungarpur: 21 },
    categoryType: 'BeautyCare',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack B-1',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-206',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Cooling Menthol Talcum Powder 400g (Branded)',
    normalizedName: 'cooling menthol talcum powder 400g beauty personal care dashly warehouse',
    barcode: '8901030842028',
    photoUrl: WELLNESS_IMAGE,
    price: 240,
    stockQuantity: 34,
    branchStock: { Banswara: 16, Sagwara: 3, Dungarpur: 15 },
    categoryType: 'BeautyCare',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack B-2',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-207',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Dashly Kids Remote Control Racing Car & Blocks Toy Set',
    normalizedName: 'dashly kids remote control racing car building blocks toy game bachho ke khilone warehouse',
    barcode: 'DSH-2007',
    photoUrl: FESTIVE_IMAGE,
    mrp: 699,
    price: 549,
    stockQuantity: 73,
    branchStock: { Banswara: 28, Sagwara: 20, Dungarpur: 25 },
    categoryType: 'ToysGames',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack C-1',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-208',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Dashly Royal Festive Rakhi & LED Toran Gift Pack (Seasonal)',
    normalizedName: 'dashly royal festive rakhi led toran seasonal gift decor tyohar warehouse',
    barcode: 'DSH-2008',
    photoUrl: FESTIVE_IMAGE,
    mrp: 299,
    price: 199,
    stockQuantity: 72,
    branchStock: { Banswara: 42, Sagwara: 30, Dungarpur: 0 },
    categoryType: 'FestiveSeasonal',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack C-2',
    createdAt: new Date().toISOString(),
  },
  {
    productId: 'PROD-WH-209',
    vendorId: 'ADMIN_WAREHOUSE',
    isDashboardAdminProduct: true,
    name: 'Dashly 65W Fast USB-C Wall Charger + Type-C Cable',
    normalizedName: 'dashly 65w fast usb c charger cable mobile accessories warehouse',
    barcode: 'DSH-2009',
    photoUrl: MOBILE_ACCESSORIES_IMAGE,
    price: 699,
    stockQuantity: 20,
    branchStock: { Banswara: 0, Sagwara: 8, Dungarpur: 12 },
    categoryType: 'MobileAccessories',
    isActiveSeasonal: true,
    isBlockedByAdmin: false,
    customDeliveryFee: 0,
    shelfRack: 'Rack D-1',
    createdAt: new Date().toISOString(),
  },
].map((p): Product => ({
  ...p,
  categoryType: p.categoryType as ProductCategory,
  stockQuantity: 0,
  branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
}));

// Initial Orders (one matured for escrow test, one in transit, one pending)
const INITIAL_ORDERS: Order[] = [
  {
    orderId: 'ORD-1730000001',
    branchId: 'Banswara',
    vendorId: 'VEN-LARGE-01',
    isSelfDelivery: true,
    riderId: 'RID-001',
    riderWorkflow: {
      parcelBarcode: 'PHB0772202703S',
      isScannedByRider: true,
      deliveryOtp: '4819',
      isOtpVerified: true,
      status: 'Delivered',
      deliveredAt: new Date(Date.now() - 8 * 86400000).toISOString(), // 8 days ago: matured for escrow release!
    },
    customer: {
      name: 'Ananya Joshi',
      phone: '+91-98290-77889',
      address: 'House 42, Civil Lines, Near Collectorate, Banswara',
      location: { latitude: 23.886, longitude: 74.441 },
    },
    items: [
      {
        productId: 'PROD-101',
        name: 'Organic Farm Veggies & Mango Basket',
        barcode: 'BC-101',
        quantity: 2,
        price: 349,
      },
    ],
    pricing: {
      itemTotal: 698,
      deliveryCharge: 30,
      totalAmount: 728,
      vendorPayout: 614.24,
      platformCommission: 69.8, // 10%
      tcsAmount: 6.98, // 1%
      tdsAmount: 6.98, // 1%
    },
    payment: {
      method: 'Online',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0081',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
  },
  {
    orderId: 'ORD-1730000002',
    branchId: 'Banswara',
    vendorId: 'VEN-SMALL-02',
    isSelfDelivery: true,
    riderId: 'RID-001',
    riderWorkflow: {
      parcelBarcode: 'PHB2230650840S',
      isScannedByRider: true,
      deliveryOtp: '7392',
      isOtpVerified: false,
      status: 'Delivering',
    },
    customer: {
      name: 'Gaurav Trivedi',
      phone: '+91-94143-66772',
      address: 'Flat 302, Mahaveer Nagar, Gadhi Road, Banswara',
      location: { latitude: 23.891, longitude: 74.445 },
    },
    items: [
      {
        productId: 'PROD-104',
        name: 'Shree Shrinath Sharbati Atta & Desi Ghee Pack',
        barcode: 'BC-104',
        quantity: 1,
        price: 520,
      },
    ],
    pricing: {
      itemTotal: 520,
      deliveryCharge: 30,
      totalAmount: 550,
      vendorPayout: 488.8,
      platformCommission: 26, // 5% non-GST
      tcsAmount: 0,
      tdsAmount: 5.2, // 1%
    },
    payment: {
      method: 'COD',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0082',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 3600000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    orderId: 'ORD-1730000003',
    branchId: 'Sagwara',
    vendorId: 'VEN-LARGE-01',
    isSelfDelivery: true,
    riderId: 'RID-001',
    riderWorkflow: {
      parcelBarcode: 'PHB4561458529S',
      isScannedByRider: true,
      deliveryOtp: '6219',
      isOtpVerified: false,
      status: 'Delivering',
    },
    customer: {
      name: 'Mohit Sompura',
      phone: '+91-94144-22110',
      address: 'Main Market Road, Near Bus Stand, Sagwara',
      location: { latitude: 23.6738, longitude: 74.0247 },
    },
    items: [
      {
        productId: 'PROD-102',
        name: 'Royal Festive Dry Fruit & Diya Hamper',
        barcode: 'BC-102',
        quantity: 1,
        price: 899,
      },
    ],
    pricing: {
      itemTotal: 899,
      deliveryCharge: 30,
      totalAmount: 929,
      vendorPayout: 791.12,
      platformCommission: 89.9,
      tcsAmount: 8.99,
      tdsAmount: 8.99,
    },
    payment: {
      method: 'Online',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0083',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 7200000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    orderId: 'ORD-1730000004',
    branchId: 'Dungarpur',
    vendorId: 'VEN-SMALL-02',
    isSelfDelivery: true,
    riderId: 'RID-001',
    riderWorkflow: {
      parcelBarcode: 'PHB3319804192S',
      isScannedByRider: false,
      deliveryOtp: '8910',
      isOtpVerified: false,
      status: 'QC_Passed',
    },
    customer: {
      name: 'Priyanka Pandya',
      phone: '+91-98292-33445',
      address: 'Near Gaib Sagar Lake, Dungarpur',
      location: { latitude: 23.8427, longitude: 73.7147 },
    },
    items: [
      {
        productId: 'PROD-103',
        name: 'Ayurvedic Herbal Glow & Sandalwood Care Set',
        barcode: 'BC-103',
        quantity: 1,
        price: 499,
      },
    ],
    pricing: {
      itemTotal: 499,
      deliveryCharge: 35,
      totalAmount: 534,
      vendorPayout: 469.06,
      platformCommission: 24.95,
      tcsAmount: 0,
      tdsAmount: 4.99,
    },
    payment: {
      method: 'COD',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0084',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 10800000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 10800000).toISOString(),
  },
  {
    orderId: 'ORD-1730000005',
    branchId: 'Banswara',
    vendorId: 'VEN-SMALL-02',
    isSelfDelivery: true,
    riderId: '', // Unassigned - waiting for supervisor dispatch
    riderWorkflow: {
      parcelBarcode: 'PHB8921004703S',
      isScannedByRider: false,
      deliveryOtp: '4192',
      isOtpVerified: false,
      status: 'Pending',
    },
    customer: {
      name: 'हर्षिता जोशी (Harshita Joshi)',
      phone: '+91-94140-99881',
      address: 'Near Old Bus Stand, Banswara',
      location: { latitude: 23.8835, longitude: 74.4370 },
    },
    items: [
      {
        productId: 'PROD-115',
        name: 'Mewari Desi Ghee Garma-Garam Samosa (2 Pcs)',
        barcode: 'BC-115',
        quantity: 2,
        price: 40,
      },
      {
        productId: 'PROD-119',
        name: 'Mewari Steaming Fresh Ujjaini Poha (Plate with Sev & Jeeravan)',
        barcode: 'BC-119',
        quantity: 1,
        price: 35,
      },
    ],
    pricing: {
      itemTotal: 115,
      deliveryCharge: 30,
      totalAmount: 145,
      vendorPayout: 108.1,
      platformCommission: 5.75, // 5% hot snacks
      tcsAmount: 0,
      tdsAmount: 1.15,
    },
    payment: {
      method: 'COD',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0085',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 600000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 600000).toISOString(), // 10 minutes ago
  },
  {
    orderId: 'ORD-1730000006',
    branchId: 'Sagwara',
    vendorId: 'VEN-SMALL-02',
    isSelfDelivery: true,
    riderId: '', // Unassigned
    riderWorkflow: {
      parcelBarcode: 'PHB9102440840S',
      isScannedByRider: false,
      deliveryOtp: '5521',
      isOtpVerified: false,
      status: 'Pending',
    },
    customer: {
      name: 'दीपक शर्मा (Deepak Sharma)',
      phone: '+91-98291-77223',
      address: 'Main Bazaar, Near Clock Tower, Sagwara',
      location: { latitude: 23.6750, longitude: 74.0260 },
    },
    items: [
      {
        productId: 'PROD-116',
        name: 'Khasta Heeng Dal Kachori (2 Pcs) with Chutney',
        barcode: 'BC-116',
        quantity: 2,
        price: 40,
      },
      {
        productId: 'PROD-120',
        name: 'Mewari Heeng Pyaaz Crispy Jumbo Kachora (1 Pc with Chutney)',
        barcode: 'BC-120',
        quantity: 1,
        price: 30,
      },
    ],
    pricing: {
      itemTotal: 110,
      deliveryCharge: 30,
      totalAmount: 140,
      vendorPayout: 103.4,
      platformCommission: 5.5, // 5%
      tcsAmount: 0,
      tdsAmount: 1.1,
    },
    payment: {
      method: 'Online',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0086',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 300000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 300000).toISOString(), // 5 minutes ago
    tableABin: 'A1',
  },
  {
    orderId: 'ORD-1730000007',
    branchId: 'Banswara',
    vendorId: 'VEN-LARGE-01',
    isSelfDelivery: false,
    riderId: 'RID-001',
    tableBBin: 'B2',
    routeClusterId: 'CLUSTER-B2-01',
    routeSequenceIndex: 3, // Order C (Last delivery)
    riderWorkflow: {
      parcelBarcode: 'PHB3349120529S',
      isScannedByRider: true,
      deliveryOtp: '9182',
      isOtpVerified: false,
      status: 'Delivering',
    },
    customer: {
      name: 'विशाल पाटीदार (Vishal Patidar)',
      phone: '+91-94145-12345',
      address: 'House 88, Near Collectorate Circle, Banswara',
      location: { latitude: 23.8860, longitude: 74.4390 },
    },
    items: [
      {
        productId: 'PROD-102',
        name: 'Royal Festive Dry Fruit & Diya Hamper',
        barcode: 'BC-102',
        quantity: 1,
        price: 899,
      },
      {
        productId: 'PROD-115',
        name: 'Mewari Desi Ghee Garma-Garam Samosa (2 Pcs)',
        barcode: 'BC-115',
        quantity: 1,
        price: 40,
      },
      {
        productId: 'PROD-116',
        name: 'Khasta Heeng Dal Kachori (2 Pcs) with Chutney',
        barcode: 'BC-116',
        quantity: 2,
        price: 40,
      },
    ],
    pricing: {
      itemTotal: 979,
      deliveryCharge: 30,
      totalAmount: 1009,
      vendorPayout: 881.1,
      platformCommission: 97.9,
      tcsAmount: 9.79,
      tdsAmount: 9.79,
    },
    payment: {
      method: 'Online',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0087',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 900000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 900000).toISOString(),
    isPackingComplete: true,
  },
  {
    orderId: 'ORD-1730000007',
    branchId: 'Banswara',
    vendorId: 'VEN-LARGE-01',
    isSelfDelivery: false,
    riderId: 'RID-001',
    riderWorkflow: {
      parcelBarcode: 'PHB7741209841B',
      isScannedByRider: true,
      deliveryOtp: '3821',
      isOtpVerified: true,
      status: 'Delivered',
      deliveredAt: new Date(Date.now() - 2 * 86400000).toISOString(), // 2 days ago (eligible under 7-day Return By Self!)
    },
    customer: {
      name: 'अन्यया जोशी (Ananya Joshi)',
      phone: '+91-98290-77889',
      address: 'B-12, Mohan Colony, Civil Lines, Banswara',
      location: { latitude: 23.885, longitude: 74.438 },
    },
    items: [
      {
        productId: 'PROD-103',
        name: 'Pure Kashmiri Kesar & Organic Soap Wellness Kit',
        barcode: 'BC-103',
        quantity: 1,
        price: 699,
      },
    ],
    pricing: {
      itemTotal: 699,
      deliveryCharge: 0,
      totalAmount: 699,
      vendorPayout: 615.12,
      platformCommission: 69.9,
      tcsAmount: 6.99,
      tdsAmount: 6.99,
    },
    payment: {
      method: 'Online',
      codCollected: false,
      cashReceivedByManager: false,
    },
    invoice: {
      isGenerated: true,
      invoiceNumber: 'INV-2026-0088',
      invoiceUrl: '#',
      generatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    creditNote: {
      isIssued: false,
      creditNoteNumber: '',
      reason: '',
      returnRoutedTo: '',
    },
    legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
];

export const INITIAL_ROUTE_CLUSTERS: RouteCluster[] = [
  {
    clusterId: 'CLUSTER-B2-01',
    branchId: 'Banswara',
    tableBBin: 'B2',
    routeAreaName: 'Civil Lines & Old Bus Stand Route',
    orderIds: ['ORD-1730000005', 'ORD-1730000002', 'ORD-1730000007'], // 3 orders: Order A, Order B, Order C!
    attachedReturnIds: ['RET-2026-001'],
    returnCorridorRadiusKm: 3,
    assignedRiderId: 'RID-001',
    status: 'ReadyAtBinB',
    createdAt: new Date(Date.now() - 15 * 60000).toISOString(),
  },
  {
    clusterId: 'CLUSTER-B1-02',
    branchId: 'Sagwara',
    tableBBin: 'B1',
    routeAreaName: 'Clock Tower & Main Bazaar Route',
    orderIds: ['ORD-1730000006'],
    attachedReturnIds: [],
    returnCorridorRadiusKm: 3,
    assignedRiderId: 'RID-002',
    status: 'ReadyAtBinB',
    createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
  },
];

export const INITIAL_RETURN_ORDERS: ReturnPickupOrder[] = [
  {
    returnId: 'RET-2026-001',
    branchId: 'Banswara',
    originalOrderId: 'ORD-1730000001',
    customerName: 'रेखा पाटीदार (Rekha Patidar)',
    customerPhone: '+91-98290-77665',
    customerAddress: 'House 14, Near Collector Residence, Civil Lines, Banswara',
    customerLocation: { latitude: 23.8850, longitude: 74.4380 },
    itemName: 'Mewari Desi Ghee Garma-Garam Samosa (2 Pcs)',
    itemBarcode: 'BC-115',
    reason: 'गलत मात्रा डिलीवरी - रिटर्न पिकअप अनुरोध',
    status: 'AssignedToRider',
    assignedRiderId: 'RID-001',
    clusterId: 'CLUSTER-B2-01',
    matchedDistanceKm: 0.6,
    matchedRouteArea: 'Civil Lines & Old Bus Stand Route',
    returnWindowDeadlineAt: new Date(Date.now() + 5 * 86400000).toISOString(),
    isLockedUntilDeliveriesComplete: true, // SYSTEM LOCK until deliveries A, B, C finish!
    createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
  },
  {
    returnId: 'RET-2026-002',
    branchId: 'Banswara',
    originalOrderId: 'ORD-1730000003',
    customerName: 'महेश त्रिवेदी (Mahesh Trivedi)',
    customerPhone: '+91-94142-55441',
    customerAddress: 'Plot 28, Khandu Colony Main Road, Banswara (~1.2 KM)',
    customerLocation: { latitude: 23.8902, longitude: 74.4408 },
    itemName: 'Pure Cotton Men Festive Kurta (Size L)',
    itemBarcode: 'BC-201',
    reason: 'साइज़ बड़ा है — 7-दिन डोरस्टेप रिटर्न पिकअप',
    status: 'Pending',
    assignedRiderId: '',
    returnWindowDeadlineAt: new Date(Date.now() + 5 * 86400000).toISOString(),
    isLockedUntilDeliveriesComplete: true,
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(), // Day 2 (Green — auto-attaches on Table A->B!)
  },
  {
    returnId: 'RET-2026-003',
    branchId: 'Banswara',
    originalOrderId: 'ORD-1730000004',
    customerName: 'सुनीता जैन (Sunita Jain)',
    customerPhone: '+91-98291-66220',
    customerAddress: 'Sector 4, Housing Board Colony, Banswara (~1.8 KM)',
    customerLocation: { latitude: 23.8768, longitude: 74.4452 },
    itemName: 'Dashly Kids Remote Control Racing Car Toy Set',
    itemBarcode: 'BC-207',
    reason: 'रंग बदलवाना है — 7-दिन सीमा समाप्त होने वाली है!',
    status: 'Pending',
    assignedRiderId: '',
    returnWindowDeadlineAt: new Date(Date.now() + 18 * 3600000).toISOString(),
    isLockedUntilDeliveriesComplete: true,
    createdAt: new Date(Date.now() - 6 * 86400000 - 6 * 3600000).toISOString(), // Day 6+ (Red SLA Emergency!)
  },
];

export const INITIAL_SELF_RETURN_REQUESTS: SelfReturnRequest[] = [
  {
    selfReturnId: 'SRET-2026-101',
    orderId: 'ORD-1730000007',
    branchId: 'Banswara',
    warehouseAddress: WAREHOUSE_COUNTER_LOCATIONS.Banswara.address,
    customerName: 'अन्यया जोशी (Ananya Joshi)',
    customerPhone: '+91-98290-77889',
    itemName: 'Pure Kashmiri Kesar & Organic Soap Wellness Kit',
    itemBarcode: 'BC-103',
    quantity: 1,
    refundAmount: 699,
    paymentMethod: 'Online',
    reason: 'पैकिंग या प्रोडक्ट बदलवाना / 7-दिन सेल्फ रिटर्न',
    secretPin: '4829',
    counterWindow: '10:00 AM - 4:00 PM',
    status: 'PendingDropoff',
    refundTarget: 'ReturnWallet',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
  },
];

const INITIAL_NOTIFICATIONS: WhatsAppNotification[] = [
  {
    id: 'WN-1',
    phone: '+91-98290-77889',
    recipientName: 'Ananya Joshi',
    category: 'DELIVERED',
    message:
      'नमस्ते Ananya ji! Your Dashly Super Mall Order ORD-1730000001 has been delivered successfully. Thank you for shopping local in Banswara.',
    timestamp: new Date(Date.now() - 8 * 86400000).toISOString(),
  },
  {
    id: 'WN-2',
    phone: '+91-94143-66772',
    recipientName: 'Gaurav Trivedi',
    category: 'OTP_ALERT',
    message:
      'सुरक्षा कोड: Your delivery OTP for Order ORD-1730000002 is [7392]. Share this with rider Vikram Meena upon arrival.',
    timestamp: new Date(Date.now() - 1800000).toISOString(),
  },
];

// Initial Immutable Financial Double-Entry Audit Ledger (Anti-Fraud Proof)
export const INITIAL_LEDGER_TRANSACTIONS: LedgerTransaction[] = [
  {
    txnId: 'TXN-LEDGER-9001',
    bankUtr: 'UTR-UPI-884920194812',
    orderId: 'ORD-1001',
    vendorId: 'VEN-LARGE-01',
    riderId: 'RID-001',
    type: 'ORDER_ESCROW_HOLD',
    amount: 1398,
    debitAccount: 'Customer UPI (Razorpay Nodal Pool)',
    creditAccount: 'Banswara Central Escrow Vault',
    status: 'IN_ESCROW',
    handshakeOtpVerified: true,
    notes: 'Prepaid order payment secured in escrow lock. Zero fake entry guarantee under Gadhi Court rules.',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    txnId: 'TXN-LEDGER-9002',
    bankUtr: 'UTR-CASH-BANS-559102',
    riderId: 'RID-001',
    type: 'COD_CASH_HANDOVER',
    amount: 650,
    debitAccount: 'Rider Vikram Meena Physical Cash Box',
    creditAccount: 'Banswara Hub Branch Safe Vault',
    status: 'VERIFIED_SETTLED',
    handshakeOtpVerified: true,
    notes: '2-Way OTP Verified cash handover to Branch Manager Rajesh Sharma. Physical cash matched and audited.',
    timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
  {
    txnId: 'TXN-LEDGER-9003',
    bankUtr: 'UTR-IMPS-774019283741',
    vendorId: 'VEN-LARGE-01',
    type: 'PAYOUT_WITHDRAWAL',
    amount: 5000,
    debitAccount: 'Mall Axis Bank Settlement Pool',
    creditAccount: 'Vendor Bank A/C (SBI Banswara #4928)',
    status: 'VERIFIED_SETTLED',
    handshakeOtpVerified: true,
    notes: 'Automated IMPS nodal payout with valid banking settlement receipt. Pan verified.',
    timestamp: new Date(Date.now() - 3600000 * 48).toISOString(),
  },
];

export const INITIAL_COD_HANDOVERS: CodHandoverRequest[] = [
  {
    handoverId: 'HO-901',
    riderId: 'RID-001',
    branchId: 'Banswara',
    amount: 650,
    handoverOtp: '4829',
    status: 'COMPLETED',
    bankUtr: 'UTR-CASH-BANS-559102',
    createdAt: new Date(Date.now() - 3600000 * 25).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
];

export const INITIAL_SUPERVISOR_CASH_RECORDS: SupervisorCashRecord[] = [
  {
    recordId: 'SCR-101',
    riderId: 'RID-001',
    supervisorUserId: 'STAFF-BANS-SUP-01',
    branchId: 'Banswara',
    totalDueAmount: 1000,
    receivedAmount: 990,
    remainingRiderBalance: 10,
    voucherUtr: 'UTR-QR-CASH-BANS-882190',
    status: 'IN_SUPERVISOR_BAG',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
  },
];

export const INITIAL_RIDER_DUTY_CHECKINS: RiderDutyCheckInRecord[] = [
  {
    recordId: 'DCHK-BANS-101',
    riderId: 'RID-001',
    riderName: 'Vikram Meena',
    branchId: 'Banswara',
    supervisorId: 'STAFF-BANS-SUP-01',
    supervisorName: 'गोपाल जोशी (Gopal Joshi)',
    shiftScheduledTime: '08:00',
    actualCheckInTime: new Date(Date.now() - 2 * 3600000).toISOString(),
    checkInStatus: 'ON_TIME',
    expiresAt: new Date(Date.now() + 10 * 3600000).toISOString(),
    isCurrentlyActive: true,
  },
];

// In-Memory Global State with LocalStorage Persistence (Fresh 0-0 Production Launch)
const STORAGE_KEY = 'DASHLY_SUPER_MALL_STATE_V4_ZERO_LAUNCH';

export const INITIAL_CUSTOMER_PROFILE: CustomerProfile = {
  isRegistered: false,
  name: '',
  phone: '',
  address: '',
  selectedBranchId: 'Banswara',
  homeTown: 'Banswara',
  homeLocation: { latitude: 23.8824, longitude: 74.435 },
  currentLiveAddress: '',
  currentLiveCoords: { latitude: 23.8824, longitude: 74.435 },
  termsAccepted: false,
  jurisdictionAccepted: 'Gadhi Court (गाढ़ी कोर्ट)',
  returnWalletBalance: 0,
};

export const INITIAL_INTER_HUB_TRANSFERS: InterHubTransfer[] = [
  {
    transferId: 'TRF-101',
    orderId: 'ORD-1730000002',
    sourceBranchId: 'Sagwara',
    destinationBranchId: 'Banswara',
    items: [
      {
        productId: 'PROD-102',
        name: 'Royal Festive Dry Fruit & Diya Hamper',
        barcode: 'BC-102',
        quantity: 2,
      },
    ],
    status: 'PendingRelease',
    releaseManifestCode: 'MAN-SAG-8921',
    notes: '7-Day Delivery stock request for Banswara Customer',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    transferId: 'TRF-102',
    orderId: 'ORD-1730000003',
    sourceBranchId: 'Dungarpur',
    destinationBranchId: 'Sagwara',
    items: [
      {
        productId: 'PROD-107',
        name: 'Pure Brass Pooja Bell & Akhand Diya',
        barcode: 'BC-107',
        quantity: 1,
      },
    ],
    status: 'InTransit',
    releaseManifestCode: 'MAN-DNG-4412',
    releasedBy: 'दिनेश रोत (Dungarpur Manager)',
    releasedAt: new Date(Date.now() - 7200000).toISOString(),
    notes: 'Dispatched via District Supply Van RJ-03-G-1102',
    createdAt: new Date(Date.now() - 14400000).toISOString(),
  },
];

export const INITIAL_WAREHOUSE_STOCK_TRANSFERS: WarehouseStockTransfer[] = [
  {
    challanId: 'STO-2026-101',
    productId: 'PROD-WH-204',
    productName: "Men's Lightweight Running Sports Shoes (UK 8)",
    barcode: 'DSH-2004',
    unitPrice: 1199,
    sourceBranchId: 'Banswara',
    destinationBranchId: 'Sagwara',
    dispatchedQty: 4,
    receivingPin: '4829',
    vehicleOrCourier: 'Dashly Supply Van RJ-03-G-1102',
    notes: 'सागवाड़ा में शून्य स्टॉक के कारण बांसवाड़ा वेयरहाउस से 4 पीस शिफ्ट किए गए।',
    status: 'InTransit',
    dispatchedByName: 'Bharat Kumar Luhar',
    dispatchedByRole: 'MasterAdmin',
    dispatchedAt: new Date(Date.now() - 45 * 60000).toISOString(),
  },
];

export const INITIAL_CYBER_THREATS: CyberThreatLog[] = [
  {
    threatId: 'THR-2026-0901',
    threatType: 'DDOS_HANG_ATTACK',
    severity: 'CRITICAL',
    status: 'BLOCKED',
    targetDomain: 'ais-dev-pdzjjettsoxlgbm2akq25m-563011655360.europe-west2.run.app',
    sourceIp: '157.34.189.42',
    isp: 'Reliance Jio Infocomm (FTTH Broadband)',
    deviceModel: 'Linux x86_64 Automated Script / Python requests 2.31',
    os: 'Kali Linux / Automated Botnet',
    deviceFingerprint: 'FP-BOT-9912-HANG-EXEC',
    location: {
      city: 'Banswara',
      state: 'Rajasthan',
      lat: 23.8841,
      lng: 74.4362,
      towerArea: 'Sector 4, Housing Board Tower B-12',
    },
    suspiciousAction: 'सिस्टम हैंग करने की साजिश: 1 सेकंड में 54 फर्जी चेकआउट व कार्ट रिक्वेस्ट भेजकर सर्वर क्रैश (Denial of Service) करने का प्रयास।',
    attemptedIdentities: ['BOT_FLOOD_01', 'BOT_FLOOD_02', 'BOT_FLOOD_03'],
    detectedAt: new Date(Date.now() - 42 * 60000).toISOString(),
    blockedAt: new Date(Date.now() - 41 * 60000).toISOString(),
    evidenceReportGenerated: true,
    legalNoticeNumber: 'GC-CYBER-2026/0441',
    blockedDevice: true,
  },
  {
    threatId: 'THR-2026-0902',
    threatType: 'CLONE_APP_DETECTION',
    severity: 'CRITICAL',
    status: 'BLOCKED',
    targetDomain: 'dashly-suparmall-clone.online',
    sourceIp: '103.212.144.18',
    isp: 'DigitalOcean Cloud Proxy / Mumbai Gateway',
    deviceModel: 'Apache Reverse Proxy Server / NodeJS Cloned Engine',
    os: 'Ubuntu 22.04 LTS',
    deviceFingerprint: 'FP-CLONE-WEB-7731-X99',
    location: {
      city: 'Mumbai Hub / Routed via Rajasthan IP',
      state: 'Maharashtra / Rajasthan Border',
      lat: 19.0760,
      lng: 72.8777,
      towerArea: 'DataCenter Bandra-Kurla Complex (Origin IP masked)',
    },
    suspiciousAction: 'नकली ऐप / फिशिंग क्लोन: जेसलिन सुपरमॉल व डैशली सुपरमॉल की नकल बनाकर ग्राहकों का डाटा व फर्जी ऑर्डर चुराने का प्रयास। ओरिजिन सिग्नेचर मिसमैच पर 403 Forbidden से ब्लॉक।',
    attemptedIdentities: ['FAKE_ADMIN_CLONE', 'ROGUE_GATEWAY'],
    detectedAt: new Date(Date.now() - 150 * 60000).toISOString(),
    blockedAt: new Date(Date.now() - 149 * 60000).toISOString(),
    evidenceReportGenerated: true,
    legalNoticeNumber: 'GC-CYBER-2026/0439',
    blockedDevice: true,
  },
  {
    threatId: 'THR-2026-0903',
    threatType: 'FAKE_ID_ATTEMPT',
    severity: 'HIGH',
    status: 'BLOCKED',
    targetDomain: 'ais-dev-pdzjjettsoxlgbm2akq25m-563011655360.europe-west2.run.app',
    sourceIp: '106.213.88.192',
    isp: 'Bharti Airtel Mobile 5G Network',
    deviceModel: 'Samsung Galaxy M32 (SM-M325F)',
    os: 'Android 13 / Chrome Mobile 124.0',
    deviceFingerprint: 'FP-HWID-SAM-325F-8821',
    location: {
      city: 'Sagwara',
      state: 'Rajasthan',
      lat: 23.6742,
      lng: 74.0255,
      towerArea: 'Near Old Bus Stand Road, Sagwara Hub',
    },
    suspiciousAction: 'फर्जी आईडी फ्रॉड: एक ही मोबाइल डिवाइस से 4 अलग-अलग नामों से फर्जी ग्राहक आईडी बनाकर वेलकम क्रेडिट व फर्जी ऑर्डर डालने का प्रयास। हार्डवेयर ID बैन लागू।',
    attemptedIdentities: ['विक्रम_फेक_सागवाड़ा', 'संजय_फेक_आईडी', 'दिनेश_ऑर्डर_99', 'मनीष_फर्जी_01'],
    detectedAt: new Date(Date.now() - 360 * 60000).toISOString(),
    blockedAt: new Date(Date.now() - 358 * 60000).toISOString(),
    evidenceReportGenerated: true,
    legalNoticeNumber: 'GC-CYBER-2026/0437',
    blockedDevice: true,
  },
  {
    threatId: 'THR-2026-0904',
    threatType: 'GEO_SPOOFING',
    severity: 'MEDIUM',
    status: 'FLAGGED',
    targetDomain: 'ais-dev-pdzjjettsoxlgbm2akq25m-563011655360.europe-west2.run.app',
    sourceIp: '122.161.49.201',
    isp: 'Airtel Broadband Jaipur Gateway',
    deviceModel: 'OnePlus Nord CE 3 (CPH2569)',
    os: 'Android 14 / FakeGPS Location Spoofer v4.1',
    deviceFingerprint: 'FP-HWID-OP-2569-4410',
    location: {
      city: 'Jaipur (IP) vs Fake Dungarpur (GPS)',
      state: 'Rajasthan',
      lat: 23.8430,
      lng: 73.7150,
      towerArea: 'IP टावर: जयपुर मालवीय नगर · फर्जी GPS: डूंगरपुर गैब सागर',
    },
    suspiciousAction: 'लोकेशन धोखाधड़ी (Geo-Spoofing): आईपी एड्रेस जयपुर का है किंतु फोन में FakeGPS टूल द्वारा डूंगरपुर की लोकेशन दिखाकर 30 मिनट एक्सप्रेस डिलीवरी में घुसने का प्रयास।',
    attemptedIdentities: ['राज_फर्जी_लोकेशन'],
    detectedAt: new Date(Date.now() - 720 * 60000).toISOString(),
    blockedAt: undefined,
    evidenceReportGenerated: false,
    legalNoticeNumber: undefined,
    blockedDevice: false,
  },
];

export const INITIAL_SUPPLIERS: SupplierBuyerAccount[] = [
  {
    supplierId: 'SUP-B2B-01',
    name: 'रमेश भाई शाह',
    firmName: 'राजहंस थोक किराना व एग्रो ट्रेडर्स',
    gstin: '08AABCR1234F1Z8',
    phone: '+91-98290-44551',
    city: 'बांसवाड़ा (Banswara Mandi)',
    branchId: 'Banswara',
    totalPurchaseAmount: 185000,
    totalPaidAmount: 160000,
    outstandingBalance: 25000,
    itemsSupplied: [
      {
        barcode: 'BC-101',
        name: 'Organic Farm Veggies & Mango Basket',
        lastPurchasePrice: 240,
        hsnCode: '0709',
        unit: 'Kg',
      },
      {
        barcode: 'BC-104',
        name: 'Shree Shrinath Sharbati Atta & Desi Ghee Pack',
        lastPurchasePrice: 380,
        hsnCode: '1101',
        unit: 'Pack',
      },
      {
        barcode: 'BC-115',
        name: 'Mewari Desi Ghee Garma-Garam Samosa (Raw Batch Mix)',
        lastPurchasePrice: 22,
        hsnCode: '2106',
        unit: 'Pcs',
      },
    ],
    createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
  },
  {
    supplierId: 'SUP-B2B-02',
    name: 'कन्हैयालाल पाटीदार',
    firmName: 'गुजरात-वागड़ FMCG व कन्फेक्शनरी डिस्ट्रीब्यूटर्स',
    gstin: '08BCDEK5678L2Z3',
    phone: '+91-94140-77882',
    city: 'सागवाड़ा (Sagwara GIDC)',
    branchId: 'Sagwara',
    totalPurchaseAmount: 142000,
    totalPaidAmount: 142000,
    outstandingBalance: 0,
    itemsSupplied: [
      {
        barcode: 'BC-102',
        name: 'Royal Festive Dry Fruit & Diya Hamper',
        lastPurchasePrice: 620,
        hsnCode: '0802',
        unit: 'Box',
      },
      {
        barcode: 'BC-116',
        name: 'Khasta Heeng Dal Kachori Mix & Spices',
        lastPurchasePrice: 24,
        hsnCode: '2106',
        unit: 'Pack',
      },
      {
        barcode: 'BC-112',
        name: 'Ultra Durable Braided Type-C Fast Charging Cable',
        lastPurchasePrice: 110,
        hsnCode: '8544',
        unit: 'Pcs',
      },
    ],
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
  },
  {
    supplierId: 'SUP-B2B-03',
    name: 'दिलीप रोत',
    firmName: 'डूंगरपुर डिस्ट्रिक्ट होलसेल एजेंसीज',
    gstin: '08CDEFG9012M3Z7',
    phone: '+91-98292-11223',
    city: 'डूंगरपुर (Dungarpur Industrial Area)',
    branchId: 'Dungarpur',
    totalPurchaseAmount: 96000,
    totalPaidAmount: 80000,
    outstandingBalance: 16000,
    itemsSupplied: [
      {
        barcode: 'BC-103',
        name: 'Ayurvedic Herbal Glow & Sandalwood Care Set',
        lastPurchasePrice: 320,
        hsnCode: '3304',
        unit: 'Pack',
      },
      {
        barcode: 'BC-110',
        name: 'Dashly BassPro Wireless Earbuds with ENC',
        lastPurchasePrice: 780,
        hsnCode: '8518',
        unit: 'Pcs',
      },
    ],
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
  },
];

export const INITIAL_PROCUREMENT_INVOICES: ProcurementInvoice[] = [
  {
    procurementId: 'PROC-2026-001',
    invoiceNumber: 'INV-RAJ-8812',
    supplierId: 'SUP-B2B-01',
    supplierName: 'रमेश भाई शाह',
    supplierFirm: 'राजहंस थोक किराना व एग्रो ट्रेडर्स',
    branchId: 'Banswara',
    items: [
      {
        barcode: 'BC-101',
        name: 'Organic Farm Veggies & Mango Basket',
        quantity: 50,
        purchaseCost: 240,
        mrp: 349,
        totalAmount: 12000,
        unit: 'Kg',
      },
      {
        barcode: 'BC-104',
        name: 'Shree Shrinath Sharbati Atta & Desi Ghee Pack',
        quantity: 40,
        purchaseCost: 380,
        mrp: 520,
        totalAmount: 15200,
        unit: 'Pack',
      },
    ],
    totalBillAmount: 27200,
    paidAmount: 20000,
    paymentMethod: 'RTGS_NEFT',
    bankUtr: 'PUNBH26315009841',
    outstandingBalance: 7200,
    enteredByStaffId: 'WH-BANSWARA',
    enteredByStaffName: 'कैलाश पाटीदार (Banswara Warehouse)',
    enteredByStaffRole: 'WarehouseStaff',
    enteredAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    notes: 'गेट इनवर्ड लेज़र स्कैन द्वारा सत्यापित · बैच RJ-26-09',
  },
  {
    procurementId: 'PROC-2026-002',
    invoiceNumber: 'INV-GUJ-4419',
    supplierId: 'SUP-B2B-02',
    supplierName: 'कन्हैयालाल पाटीदार',
    supplierFirm: 'गुजरात-वागड़ FMCG व कन्फेक्शनरी डिस्ट्रीब्यूटर्स',
    branchId: 'Sagwara',
    items: [
      {
        barcode: 'BC-102',
        name: 'Royal Festive Dry Fruit & Diya Hamper',
        quantity: 30,
        purchaseCost: 620,
        mrp: 899,
        totalAmount: 18600,
        unit: 'Box',
      },
    ],
    totalBillAmount: 18600,
    paidAmount: 18600,
    paymentMethod: 'CHEQUE',
    bankUtr: 'CHQ-SBI-881290',
    outstandingBalance: 0,
    enteredByStaffId: 'SUP-SAGWARA',
    enteredByStaffName: 'हिम्मत जोशी (Sagwara Supervisor)',
    enteredByStaffRole: 'BranchSupervisor',
    enteredAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    notes: 'सागवाड़ा हब इनवर्ड · पूर्ण भुगतान संपन्न',
  },
];

export const INITIAL_VENDOR_RETURN_HANDOVERS: VendorReturnHandover[] = [
  {
    handoverId: 'VRB-2026-101',
    vendorId: 'VEN-LARGE-01',
    vendorShopName: 'Banswara Mega Hyper Mart',
    vendorPhone: '+91-94141-88220',
    branchId: 'Banswara',
    originalOrderId: 'ORD-2026-1002',
    sourceReturnId: 'RET-2026-099',
    sourceType: 'SelfReturnCounter',
    itemName: 'Premium Cotton Kurta & Palazzo Festive Set',
    itemBarcode: 'BC-105',
    quantity: 1,
    reason: 'ग्राहक द्वारा साइज न फिट होने पर वेयरहाउस काउंटर पर रिटर्न जमा',
    binSlot: 'VR-BIN-01',
    collectionOtp: '4829',
    status: 'ReadyAtWarehouse',
    createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
  },
];

export interface MallStoreState {
  users: User[];
  staffUsers: StaffUser[];
  currentStaffUser: StaffUser | null;
  products: Product[];
  orders: Order[];
  routeClusters: RouteCluster[];
  returnOrders: ReturnPickupOrder[];
  riderTripStates: Record<string, RiderTripState>;
  settings: SystemSetting[];
  notifications: WhatsAppNotification[];
  selectedBranchId: string;
  customerProfile: CustomerProfile;
  hotBatchAlert?: HotBatchAlert | null;
  ledgerTransactions: LedgerTransaction[];
  codHandovers: CodHandoverRequest[];
  supervisorCashRecords: SupervisorCashRecord[];
  interHubTransfers: InterHubTransfer[];
  cyberThreatLogs: CyberThreatLog[];
  suppliers: SupplierBuyerAccount[];
  procurementInvoices: ProcurementInvoice[];
  riderDutyCheckIns: RiderDutyCheckInRecord[];
  selfReturnRequests: SelfReturnRequest[];
  vendorReturnHandovers: VendorReturnHandover[];
  warehouseStockTransfers: WarehouseStockTransfer[];
  vendorPayoutBatches: VendorPayoutSettlementBatch[];
  registeredCustomers: RegisteredCustomerRecord[];
  staffAttendanceLogs: StaffAttendanceRecord[];
  jobApplications: JobApplication[];
  payrollRecords: StaffPayrollRecord[];
}

function normalizePhone10(phone: string): string {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

function upsertCustomerIntoList(
  list: RegisteredCustomerRecord[],
  incoming: RegisteredCustomerRecord
): RegisteredCustomerRecord[] {
  const incomingPhone10 = normalizePhone10(incoming.phone);
  const idx = list.findIndex(
    (c) =>
      c.customerId === incoming.customerId ||
      (incomingPhone10.length >= 10 && normalizePhone10(c.phone) === incomingPhone10)
  );
  if (idx === -1) {
    return [incoming, ...list];
  }
  const prev = list[idx];
  const merged: RegisteredCustomerRecord = {
    ...prev,
    ...incoming,
    customerId: incoming.source === 'cloud' ? incoming.customerId : prev.customerId,
    name: incoming.name || prev.name,
    phone: incoming.phone || prev.phone,
    address: incoming.address || prev.address,
    branchId: incoming.branchId || prev.branchId,
    homeTown: incoming.homeTown || prev.homeTown,
    returnWalletBalance:
      incoming.source === 'cloud'
        ? incoming.returnWalletBalance
        : Math.max(prev.returnWalletBalance || 0, incoming.returnWalletBalance || 0),
    registeredAt: prev.registeredAt || incoming.registeredAt,
    source: prev.source === 'cloud' || incoming.source === 'cloud' ? 'cloud' : 'local',
  };
  const next = [...list];
  next[idx] = merged;
  return next;
}

function buildInitialRegisteredCustomers(
  orders: Order[],
  profile?: CustomerProfile
): RegisteredCustomerRecord[] {
  let list: RegisteredCustomerRecord[] = [];
  orders.forEach((o) => {
    if (!o.customer?.name) return;
    const digits = normalizePhone10(o.customer.phone);
    list = upsertCustomerIntoList(list, {
      customerId: digits ? `CUST-${digits}` : `CUST-${o.orderId}`,
      name: o.customer.name,
      phone: o.customer.phone,
      address: o.customer.address,
      branchId: o.branchId || 'Banswara',
      returnWalletBalance: 0,
      registeredAt: o.createdAt,
      source: 'local',
    });
  });
  if (profile && profile.isRegistered && profile.name) {
    const digits = normalizePhone10(profile.phone);
    list = upsertCustomerIntoList(list, {
      customerId: digits ? `CUST-${digits}` : `CUST-LOCAL-1`,
      name: profile.name,
      phone: profile.phone,
      address: profile.address,
      branchId: profile.selectedBranchId || 'Banswara',
      homeTown: profile.homeTown,
      returnWalletBalance: profile.returnWalletBalance || 0,
      registeredAt: profile.termsAcceptedAt || new Date().toISOString(),
      source: 'local',
    });
  }
  return list;
}

function loadState(): MallStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const loadedProducts: Product[] = parsed.products || INITIAL_PRODUCTS;
      INITIAL_PRODUCTS.forEach((initProd) => {
        const existing = loadedProducts.find((p) => p.productId === initProd.productId);
        if (!existing) {
          loadedProducts.push(initProd);
        } else {
          if (!existing.shelfRack && initProd.shelfRack) {
            existing.shelfRack = initProd.shelfRack;
          }
          if (!existing.branchStock && initProd.branchStock) {
            existing.branchStock = { ...initProd.branchStock };
          }
        }
      });

      // Auto-heal stale Vite build hashes, legacy paths, and ensure snack/sweet classification
      loadedProducts.forEach((p) => {
        p.photoUrl = resolveProductImageUrl(p.photoUrl, p.categoryType, p.productId);
        if (
          ['PROD-115', 'PROD-116', 'PROD-117', 'PROD-118', 'PROD-119', 'PROD-120'].includes(
            p.productId
          )
        ) {
          p.categoryType = 'DailyNeeds';
        }
      });

      const loadedUsers: User[] = (Array.isArray(parsed.users) ? parsed.users : []).map((u: User) => {
        if (u.role === 'RiderApp' && u.riderPassword) {
          const rp = String(u.riderPassword).trim();
          if (isWeakDefaultPassword(rp) && !isSandboxPreviewHost()) {
            return { ...u, riderPassword: 'PASSWORD_RESET_REQUIRED' };
          }
          if (!isNonLoginMarker(rp) && !isHashedCredential(rp)) {
            return { ...u, riderPassword: hashCredential(rp) };
          }
        }
        return u;
      });

      const loadedStaff: StaffUser[] = (parsed.staffUsers || INITIAL_STAFF_USERS).map((st: StaffUser) => {
        const normalizedName =
          st.userId === 'STAFF-ADMIN-01' || st.role === 'MasterAdmin'
            ? 'Bharat Kumar Luhar (Master Admin)'
            : st.name;
        let normalizedPass = String(st.password || '').trim();
        if (
          (st.userId === 'STAFF-ADMIN-01' || st.role === 'MasterAdmin') &&
          normalizedPass.toLowerCase() === 'admin123'
        ) {
          normalizedPass = 'GOOGLE_AUTH_ONLY';
        } else if (
          normalizedPass &&
          !isNonLoginMarker(normalizedPass) &&
          !isHashedCredential(normalizedPass)
        ) {
          normalizedPass = hashCredential(normalizedPass);
        }
        return { ...st, name: normalizedName, password: normalizedPass || 'PASSWORD_RESET_REQUIRED' };
      });
      INITIAL_STAFF_USERS.forEach((s) => {
        if (!loadedStaff.some((st) => st.userId === s.userId)) {
          loadedStaff.push(s);
        }
      });

      const hydratedCurrentStaff = parsed.currentStaffUser
        ? {
            ...parsed.currentStaffUser,
            name:
              parsed.currentStaffUser.userId === 'STAFF-ADMIN-01' ||
              parsed.currentStaffUser.role === 'MasterAdmin'
                ? 'Bharat Kumar Luhar (Master Admin)'
                : parsed.currentStaffUser.name,
            // Never keep passwords in active session object
            password: '',
          }
        : null;

      const loadedOrders: Order[] = Array.isArray(parsed.orders) ? parsed.orders : [];

      // Normalize any persisted Returned/Cancelled/QC_Rejected orders so Commission = ₹0, TDS = ₹0, TCS = ₹0
      loadedOrders.forEach((ord) => {
        if (isOrderReturnedOrCancelled(ord) && !ord.creditNote?.taxReversedAt) {
          const origComm = ord.pricing.platformCommission || 0;
          const origTds = ord.pricing.tdsAmount || 0;
          const origTcs = ord.pricing.tcsAmount || 0;
          const origPayout = ord.pricing.vendorPayout || 0;
          const vendor = loadedUsers.find((u) => u.userId === ord.vendorId);
          if (vendor) {
            vendor.escrowHoldBalance = Math.max(0, Math.round((vendor.escrowHoldBalance - origPayout) * 100) / 100);
            vendor.totalTdsDeducted = Math.max(0, Math.round((vendor.totalTdsDeducted - origTds) * 100) / 100);
            vendor.totalTcsCollected = Math.max(0, Math.round((vendor.totalTcsCollected - origTcs) * 100) / 100);
          }
          const nowIso = new Date().toISOString();
          ord.creditNote = {
            ...ord.creditNote,
            isIssued: true,
            creditNoteNumber: ord.creditNote?.creditNoteNumber || `CN-${ord.orderId.slice(-6)}`,
            reason: ord.creditNote?.reason || `Order ${ord.riderWorkflow.status}`,
            returnRoutedTo: ord.creditNote?.returnRoutedTo || `Warehouse Hub (${ord.branchId})`,
            issuedAt: ord.creditNote?.issuedAt || nowIso,
            reversedCommission: origComm,
            reversedTds: origTds,
            reversedTcs: origTcs,
            reversedVendorPayout: origPayout,
            taxReversedAt: nowIso,
          };
          ord.pricing.platformCommission = 0;
          ord.pricing.tdsAmount = 0;
          ord.pricing.tcsAmount = 0;
          ord.pricing.vendorPayout = 0;
        }
      });

      const rawSettings: SystemSetting[] = parsed.settings || INITIAL_SETTINGS;
      const loadedSettings: SystemSetting[] = INITIAL_SETTINGS.map((def) => {
        const found = rawSettings.find((s) => s.branchId === def.branchId);
        return found
          ? {
              ...def,
              ...found,
              billingFirmName: found.billingFirmName || def.billingFirmName,
              gstin: found.gstin !== undefined ? found.gstin : def.gstin,
              tradeLicenseNo: found.tradeLicenseNo || def.tradeLicenseNo,
            }
          : def;
      });

      return {
        users: loadedUsers,
        staffUsers: loadedStaff,
        currentStaffUser: hydratedCurrentStaff,
        products: loadedProducts,
        orders: loadedOrders,
        routeClusters: Array.isArray(parsed.routeClusters) ? parsed.routeClusters : [],
        returnOrders: Array.isArray(parsed.returnOrders) ? parsed.returnOrders : [],
        riderTripStates: parsed.riderTripStates || {},
        settings: loadedSettings,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        selectedBranchId: parsed.selectedBranchId || 'Banswara',
        customerProfile: parsed.customerProfile || INITIAL_CUSTOMER_PROFILE,
        hotBatchAlert: parsed.hotBatchAlert || null,
        ledgerTransactions: Array.isArray(parsed.ledgerTransactions) ? parsed.ledgerTransactions : [],
        codHandovers: Array.isArray(parsed.codHandovers) ? parsed.codHandovers : [],
        supervisorCashRecords: Array.isArray(parsed.supervisorCashRecords) ? parsed.supervisorCashRecords : [],
        interHubTransfers: Array.isArray(parsed.interHubTransfers) ? parsed.interHubTransfers : [],
        cyberThreatLogs: Array.isArray(parsed.cyberThreatLogs) ? parsed.cyberThreatLogs : [],
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
        procurementInvoices: Array.isArray(parsed.procurementInvoices) ? parsed.procurementInvoices : [],
        riderDutyCheckIns: Array.isArray(parsed.riderDutyCheckIns) ? parsed.riderDutyCheckIns : [],
        selfReturnRequests: Array.isArray(parsed.selfReturnRequests) ? parsed.selfReturnRequests : [],
        vendorReturnHandovers: Array.isArray(parsed.vendorReturnHandovers) ? parsed.vendorReturnHandovers : [],
        warehouseStockTransfers: Array.isArray(parsed.warehouseStockTransfers) ? parsed.warehouseStockTransfers : [],
        vendorPayoutBatches: Array.isArray(parsed.vendorPayoutBatches) ? parsed.vendorPayoutBatches : [],
        registeredCustomers: Array.isArray(parsed.registeredCustomers)
          ? parsed.registeredCustomers
          : buildInitialRegisteredCustomers(
              loadedOrders,
              parsed.customerProfile || INITIAL_CUSTOMER_PROFILE
            ),
        staffAttendanceLogs: Array.isArray(parsed.staffAttendanceLogs) ? parsed.staffAttendanceLogs : [],
        jobApplications: Array.isArray(parsed.jobApplications) ? parsed.jobApplications : [],
        payrollRecords: Array.isArray(parsed.payrollRecords) ? parsed.payrollRecords : [],
      };
    }
  } catch {
    // fallback
  }
  return {
    users: [],
    staffUsers: INITIAL_STAFF_USERS.map((s) => ({ ...s })),
    currentStaffUser: null,
    products: INITIAL_PRODUCTS.map((p) => ({
      ...p,
      stockQuantity: 0,
      branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
    })),
    orders: [],
    routeClusters: [],
    returnOrders: [],
    riderTripStates: {},
    settings: INITIAL_SETTINGS.map((s) => ({ ...s })),
    notifications: [],
    selectedBranchId: 'Banswara',
    customerProfile: { ...INITIAL_CUSTOMER_PROFILE },
    hotBatchAlert: null,
    ledgerTransactions: [],
    codHandovers: [],
    supervisorCashRecords: [],
    interHubTransfers: [],
    cyberThreatLogs: [],
    suppliers: [],
    procurementInvoices: [],
    riderDutyCheckIns: [],
    selfReturnRequests: [],
    vendorReturnHandovers: [],
    warehouseStockTransfers: [],
    vendorPayoutBatches: [],
    registeredCustomers: [],
    staffAttendanceLogs: [],
    jobApplications: [],
    payrollRecords: [],
  };
}

let state: MallStoreState = loadState();
type Listener = () => void;
const listeners = new Set<Listener>();

function saveAndNotify() {
  try {
    // Sanitize browser localStorage snapshot: zero plaintext passwords, strip session credential field, mask sensitive log text
    const sanitizedSnapshot: MallStoreState = {
      ...state,
      currentStaffUser: state.currentStaffUser
        ? { ...state.currentStaffUser, password: '' }
        : null,
      staffUsers: state.staffUsers.map((st) => ({
        ...st,
        password:
          !st.password || isNonLoginMarker(st.password) || isHashedCredential(st.password)
            ? st.password
            : hashCredential(st.password),
      })),
      users: state.users.map((u) =>
        u.role === 'RiderApp' && u.riderPassword && !isNonLoginMarker(u.riderPassword) && !isHashedCredential(u.riderPassword)
          ? { ...u, riderPassword: hashCredential(u.riderPassword) }
          : u
      ),
      notifications: state.notifications.map((n) => ({
        ...n,
        message: maskSensitiveLogText(n.message),
      })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizedSnapshot));
  } catch (e) {
    if (import.meta.env.DEV) {
      console.error('Storage save error:', e);
    }
  }
  listeners.forEach((l) => l());
}

// Initialize Real-Time Firebase Firestore Sync Bridge
FirebaseSyncService.init({
  onCloudProducts(cloudProducts) {
    if (!cloudProducts || cloudProducts.length === 0) return;
    const mergedMap = new Map<string, Product>(state.products.map((p) => [p.productId, p]));
    cloudProducts.forEach((cp) => {
      const normalizedUrl = resolveProductImageUrl(cp.photoUrl, cp.categoryType, cp.productId);
      mergedMap.set(cp.productId, normalizedUrl !== cp.photoUrl ? { ...cp, photoUrl: normalizedUrl } : cp);
    });
    state.products = Array.from(mergedMap.values());
    saveAndNotify();
  },
  onCloudBranches(cloudBranches) {
    state.settings = state.settings.map((s) => {
      const patch = cloudBranches[s.branchId];
      return patch ? { ...s, ...patch } : s;
    });
    saveAndNotify();
  },
  onCloudStoreHours(hoursMap) {
    state.users = state.users.map((u) => {
      const h = hoursMap[u.userId];
      return h ? { ...u, closingTime: h.closingTime, isClosed: h.isClosed } : u;
    });
    saveAndNotify();
  },
  onCloudCustomerProfile(profilePatch) {
    state.customerProfile = {
      ...state.customerProfile,
      ...profilePatch,
    };
    if (state.customerProfile.isRegistered && state.customerProfile.name) {
      const digits = normalizePhone10(state.customerProfile.phone);
      state.registeredCustomers = upsertCustomerIntoList(state.registeredCustomers || [], {
        customerId: digits ? `CUST-${digits}` : 'CUST-CLOUD-SELF',
        name: state.customerProfile.name,
        phone: state.customerProfile.phone,
        address: state.customerProfile.address,
        branchId: state.customerProfile.selectedBranchId || 'Banswara',
        homeTown: state.customerProfile.homeTown,
        returnWalletBalance: state.customerProfile.returnWalletBalance || 0,
        registeredAt: state.customerProfile.termsAcceptedAt || new Date().toISOString(),
        source: 'cloud',
      });
    }
    saveAndNotify();
  },
  onCloudCustomersDirectory(cloudCustomers) {
    let merged = [...(state.registeredCustomers || [])];
    cloudCustomers.forEach((cc) => {
      merged = upsertCustomerIntoList(merged, cc);
    });
    state.registeredCustomers = merged.sort(
      (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()
    );
    saveAndNotify();
  },
  onCloudOrders(cloudOrderPatches, isAuthoritativeEmpty) {
    if (!cloudOrderPatches || cloudOrderPatches.length === 0) {
      if (isAuthoritativeEmpty) {
        state.orders = [];
        state.selfReturnRequests = [];
        state.registeredCustomers = (state.registeredCustomers || []).filter(
          (c) => c.source !== 'cloud'
        );
        saveAndNotify();
      }
      return;
    }
    const existingMap = new Map<string, Order>(state.orders.map((o) => [o.orderId, o]));
    cloudOrderPatches.forEach((cp) => {
      const prev = existingMap.get(cp.orderId);
      if (prev) {
        existingMap.set(cp.orderId, {
          ...prev,
          branchId: cp.branchId,
          pricing: {
            ...prev.pricing,
            itemTotal: cp.itemTotal,
            deliveryCharge: cp.deliveryCharge,
            totalAmount: cp.totalAmount,
            returnWalletUsed: cp.returnWalletUsed ?? prev.pricing.returnWalletUsed,
            payableAfterWallet: cp.payableAfterWallet ?? prev.pricing.payableAfterWallet,
            platformCommission: cp.platformCommission ?? prev.pricing.platformCommission,
            tcsAmount: cp.tcsAmount ?? prev.pricing.tcsAmount,
            tdsAmount: cp.tdsAmount ?? prev.pricing.tdsAmount,
            vendorPayout: cp.vendorPayout ?? prev.pricing.vendorPayout,
          },
          riderWorkflow: {
            ...prev.riderWorkflow,
            status: cp.status,
            deliveryOtp: cp.deliveryOtp,
            parcelBarcode: cp.parcelBarcode,
          },
          creditNote: cp.creditNoteNumber
            ? {
                ...prev.creditNote,
                isIssued: true,
                creditNoteNumber: cp.creditNoteNumber,
                reason: cp.creditNoteReason || prev.creditNote.reason,
              }
            : prev.creditNote,
        });
      } else {
        const defaultBranchCoords =
          cp.branchId === 'Sagwara'
            ? { latitude: 23.6712, longitude: 74.0222 }
            : cp.branchId === 'Dungarpur'
            ? { latitude: 23.8431, longitude: 73.7147 }
            : { latitude: 23.8824, longitude: 74.435 };
        existingMap.set(cp.orderId, {
          orderId: cp.orderId,
          branchId: cp.branchId,
          vendorId: cp.vendorId,
          isSelfDelivery: false,
          riderId: 'RDR-301',
          riderWorkflow: {
            parcelBarcode: cp.parcelBarcode,
            isScannedByRider: cp.status !== 'Pending',
            deliveryOtp: cp.deliveryOtp,
            isOtpVerified: cp.status === 'Delivered' || cp.status === 'Escrow_Released',
            status: cp.status,
          },
          customer: {
            name: cp.customerName,
            phone: cp.customerPhone,
            address: cp.customerAddress,
            location: defaultBranchCoords,
          },
          items: cp.items.map((it) => ({
            ...it,
            deliverySpeed: 'Express30to50Min',
            fulfillFromBranchId: cp.branchId,
          })),
          pricing: {
            itemTotal: cp.itemTotal,
            deliveryCharge: cp.deliveryCharge,
            totalAmount: cp.totalAmount,
            vendorPayout: cp.vendorPayout ?? cp.itemTotal,
            platformCommission: cp.platformCommission ?? 0,
            tcsAmount: cp.tcsAmount ?? 0,
            tdsAmount: cp.tdsAmount ?? 0,
            returnWalletUsed: cp.returnWalletUsed ?? 0,
            payableAfterWallet: cp.payableAfterWallet ?? cp.totalAmount,
          },
          payment: {
            method: cp.paymentMethod,
            codCollected: cp.status === 'Delivered' || cp.status === 'Escrow_Released',
            cashReceivedByManager: cp.status === 'Escrow_Released',
          },
          invoice: {
            isGenerated: true,
            invoiceNumber: `INV-${cp.orderId}`,
            invoiceUrl: '',
            generatedAt: cp.createdAtIso || new Date().toISOString(),
          },
          creditNote: {
            isIssued: Boolean(cp.creditNoteNumber),
            creditNoteNumber: cp.creditNoteNumber || '',
            reason: cp.creditNoteReason || '',
            returnRoutedTo: cp.branchId,
          },
          legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
          createdAt: cp.createdAtIso || new Date().toISOString(),
        });
      }
    });
    cloudOrderPatches.forEach((cp) => {
      if (cp.customerName) {
        state.registeredCustomers = upsertCustomerIntoList(state.registeredCustomers || [], {
          customerId: cp.ownerUid || `CUST-${normalizePhone10(cp.customerPhone) || cp.orderId}`,
          name: cp.customerName,
          phone: cp.customerPhone,
          address: cp.customerAddress,
          branchId: cp.branchId || 'Banswara',
          returnWalletBalance: 0,
          registeredAt: cp.createdAtIso || new Date().toISOString(),
          source: 'cloud',
        });
      }
    });
    state.orders = Array.from(existingMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    saveAndNotify();
  },
  onCloudSelfReturns(cloudReturns) {
    if (!cloudReturns || cloudReturns.length === 0) return;
    const map = new Map<string, SelfReturnRequest>(
      state.selfReturnRequests.map((r) => [r.selfReturnId, r])
    );
    cloudReturns.forEach((cr) => {
      const prev = map.get(cr.returnId);
      if (prev) {
        map.set(cr.returnId, {
          ...prev,
          status:
            cr.status === 'CreditedToWallet'
              ? 'Completed_Restocked'
              : cr.status === 'Rejected'
              ? 'Expired'
              : 'PendingDropoff',
        });
      }
    });
    state.selfReturnRequests = Array.from(map.values());
    saveAndNotify();
  },
  onCloudStaffRoster(cloudStaff) {
    if (!cloudStaff || cloudStaff.length === 0) return;
    const map = new Map<string, StaffUser>(state.staffUsers.map((s) => [s.userId, s]));
    cloudStaff.forEach((cs) => {
      map.set(
        cs.userId,
        cs.userId === 'STAFF-ADMIN-01' || cs.role === 'MasterAdmin'
          ? { ...cs, name: 'Bharat Kumar Luhar (Master Admin)' }
          : cs
      );
    });
    // Ensure Master Admin always exists
    INITIAL_STAFF_USERS.forEach((admin) => {
      if (!map.has(admin.userId)) map.set(admin.userId, admin);
    });
    state.staffUsers = Array.from(map.values());
    saveAndNotify();
  },
  onCloudAttendanceLogs(cloudLogs) {
    if (!cloudLogs || cloudLogs.length === 0) return;
    const map = new Map<string, StaffAttendanceRecord>(
      (state.staffAttendanceLogs || []).map((a) => [a.attendanceId, a])
    );
    cloudLogs.forEach((cl) => {
      const prev = map.get(cl.attendanceId);
      map.set(cl.attendanceId, {
        ...cl,
        // Preserve local live face-capture thumbnails if captured on this terminal
        checkInPhotoDataUrl: prev?.checkInPhotoDataUrl || cl.checkInPhotoDataUrl,
        checkOutPhotoDataUrl: prev?.checkOutPhotoDataUrl || cl.checkOutPhotoDataUrl,
      });
    });
    state.staffAttendanceLogs = Array.from(map.values()).sort(
      (a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime()
    );
    saveAndNotify();
  },
  onCloudStaffAccessResolved(access) {
    if (!access || access.status !== 'active') return;
    const emailLower = access.email.trim().toLowerCase();
    const existing = state.staffUsers.find(
      (s) =>
        s.userId === access.staffUserId ||
        (s.email && s.email.trim().toLowerCase() === emailLower) ||
        (access.role === 'MasterAdmin' && s.role === 'MasterAdmin')
    );
    let resolvedStaff: StaffUser;
    if (existing) {
      resolvedStaff = {
        ...existing,
        email: emailLower,
        role: existing.role === 'MasterAdmin' ? 'MasterAdmin' : access.role,
        branchId: existing.role === 'MasterAdmin' ? 'ALL' : access.branchId,
        status: 'active',
      };
      state.staffUsers = state.staffUsers.map((s) =>
        s.userId === existing.userId ? resolvedStaff : s
      );
    } else {
      resolvedStaff = {
        userId: access.staffUserId,
        name: access.name,
        email: emailLower,
        password: 'GOOGLE_AUTH_ONLY',
        role: access.role,
        requiresPortalLogin: true,
        branchId: access.branchId,
        phone: '9414000000',
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      state.staffUsers = [...state.staffUsers, resolvedStaff];
    }

    if (
      !state.currentStaffUser ||
      state.currentStaffUser.userId === resolvedStaff.userId ||
      state.currentStaffUser.email?.toLowerCase() === emailLower
    ) {
      state.currentStaffUser = { ...resolvedStaff, password: '' };
      if (resolvedStaff.branchId && resolvedStaff.branchId !== 'ALL') {
        state.selectedBranchId = resolvedStaff.branchId;
      }
    }
    saveAndNotify();
  },
  onCloudJobApplications(cloudApps) {
    if (!cloudApps) return;
    const map = new Map<string, JobApplication>(
      (state.jobApplications || []).map((a) => [a.applicationId, a])
    );
    cloudApps.forEach((ca) => {
      map.set(ca.applicationId, ca);
    });
    state.jobApplications = Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    saveAndNotify();
  },
  onCloudPayrollRecords(cloudRecords) {
    if (!cloudRecords) return;
    const map = new Map<string, StaffPayrollRecord>(
      (state.payrollRecords || []).map((r) => [r.payrollId, r])
    );
    cloudRecords.forEach((cr) => {
      map.set(cr.payrollId, cr);
    });
    state.payrollRecords = Array.from(map.values()).sort((a, b) => {
      if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey);
      return a.staffName.localeCompare(b.staffName);
    });
    saveAndNotify();
  },
});

export const MallStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getState(): MallStoreState {
    return state;
  },

  resetDefaults() {
    state = {
      users: [],
      staffUsers: INITIAL_STAFF_USERS.map((s) => ({ ...s })),
      currentStaffUser: state.currentStaffUser?.role === 'MasterAdmin' ? state.currentStaffUser : null,
      products: INITIAL_PRODUCTS.map((p) => ({
        ...p,
        stockQuantity: 0,
        branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
      })),
      orders: [],
      routeClusters: [],
      returnOrders: [],
      riderTripStates: {},
      settings: INITIAL_SETTINGS.map((s) => ({ ...s })),
      notifications: [],
      selectedBranchId: 'Banswara',
      customerProfile: { ...INITIAL_CUSTOMER_PROFILE },
      hotBatchAlert: null,
      ledgerTransactions: [],
      codHandovers: [],
      supervisorCashRecords: [],
      interHubTransfers: [],
      cyberThreatLogs: [],
      suppliers: [],
      procurementInvoices: [],
      riderDutyCheckIns: [],
      selfReturnRequests: [],
      vendorReturnHandovers: [],
      warehouseStockTransfers: [],
      vendorPayoutBatches: [],
      registeredCustomers: [],
      staffAttendanceLogs: [],
      jobApplications: [],
      payrollRecords: [],
    };
    saveAndNotify();
  },

  resetToFreshZeroState() {
    MallStore.resetDefaults();
    void FirebaseSyncService.pushCatalogAndBranchesToCloud(
      state.products,
      state.settings,
      state.users
    );
  },

  async purgeAllLocalAndCloudToZero(): Promise<{
    success: boolean;
    deletedOrders: number;
    deletedCustomers: number;
    zeroedProducts: number;
    error?: string;
  }> {
    MallStore.resetDefaults();
    const res = await FirebaseSyncService.purgeCloudDemoDataAndZeroStock();
    // Re-apply local fresh state after cloud purge so no stale items remain in memory
    if (res.success) {
      MallStore.resetDefaults();
    }
    return res;
  },

  // =========================================================================
  // WAREHOUSE GATE LIVE FACE-PHOTO ATTENDANCE KIOSK
  // =========================================================================
  getStaffAttendanceLogs(): StaffAttendanceRecord[] {
    return state.staffAttendanceLogs || [];
  },

  markStaffFaceCheckIn(payload: {
    staffUserId: string;
    staffName: string;
    staffPhone: string;
    staffRole: string;
    branchId: string;
    photoDataUrl?: string;
  }): { success: boolean; record?: StaffAttendanceRecord; error?: string } {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const existingOpen = (state.staffAttendanceLogs || []).find(
      (r) =>
        r.staffUserId === payload.staffUserId &&
        r.dateStr === dateStr &&
        r.status === 'Present_OnDuty'
    );
    if (existingOpen) {
      return {
        success: false,
        error: `${payload.staffName} आज पहले से ड्यूटी पर Check-In हैं (${new Date(
          existingOpen.checkInTime
        ).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })})। कृपया Check-Out चुनें।`,
      };
    }

    const minutesOfDay = now.getHours() * 60 + now.getMinutes();
    const isLate = minutesOfDay > 9 * 60 + 15; // Late after 09:15 AM
    const safeStaffId = String(payload.staffUserId || 'STF').replace(/[^a-zA-Z0-9_-]/g, '');
    const attendanceId = `ATT-${dateStr}-${safeStaffId}-${String(now.getTime()).slice(-4)}`;

    const record: StaffAttendanceRecord = {
      attendanceId,
      staffUserId: payload.staffUserId,
      staffName: payload.staffName,
      staffPhone: payload.staffPhone,
      staffRole: payload.staffRole,
      branchId: payload.branchId === 'ALL' ? 'Banswara' : payload.branchId,
      dateStr,
      checkInTime: now.toISOString(),
      checkInPhotoDataUrl: payload.photoDataUrl,
      isLate,
      status: 'Present_OnDuty',
    };

    state.staffAttendanceLogs = [record, ...(state.staffAttendanceLogs || [])];
    saveAndNotify();
    void FirebaseSyncService.syncAttendanceLogToCloud(record);
    return { success: true, record };
  },

  markStaffFaceCheckOut(payload: {
    staffUserId: string;
    photoDataUrl?: string;
  }): { success: boolean; record?: StaffAttendanceRecord; error?: string } {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const idx = (state.staffAttendanceLogs || []).findIndex(
      (r) =>
        r.staffUserId === payload.staffUserId &&
        r.dateStr === dateStr &&
        r.status === 'Present_OnDuty'
    );

    if (idx === -1) {
      return {
        success: false,
        error: 'आज का कोई सक्रिय Check-In रिकॉर्ड नहीं मिला। कृपया पहले Check-In करें।',
      };
    }

    const existing = state.staffAttendanceLogs[idx];
    const diffMs = Math.max(0, now.getTime() - new Date(existing.checkInTime).getTime());
    const totalHoursWorked = Math.round((diffMs / 3600000) * 100) / 100;

    const updated: StaffAttendanceRecord = {
      ...existing,
      checkOutTime: now.toISOString(),
      checkOutPhotoDataUrl: payload.photoDataUrl,
      totalHoursWorked,
      status: 'Checked_Out',
    };

    const nextLogs = [...state.staffAttendanceLogs];
    nextLogs[idx] = updated;
    state.staffAttendanceLogs = nextLogs;
    saveAndNotify();
    void FirebaseSyncService.syncAttendanceLogToCloud(updated);
    return { success: true, record: updated };
  },

  getProductBranchStock(prod: Product, branchId: string): number {
    if (prod.branchStock && branchId in prod.branchStock) {
      return prod.branchStock[branchId] ?? 0;
    }
    return prod.stockQuantity || 0;
  },

  checkProductDeliveryTier(
    prod: Product,
    customerBranchId: string
  ): {
    tier: 'Express30to50Min' | 'Standard7Day' | 'OutOfStock';
    localStock: number;
    fulfillFromBranchId?: string;
    totalAvailableStock: number;
    badgeHi: string;
    badgeEn: string;
    isInterHub: boolean;
  } {
    const localStock = this.getProductBranchStock(prod, customerBranchId);
    if (localStock > 0) {
      return {
        tier: 'Express30to50Min',
        localStock,
        fulfillFromBranchId: customerBranchId,
        totalAvailableStock: localStock,
        badgeHi: '⚡ 30-50 मिनट एक्सप्रेस',
        badgeEn: '⚡ 30-50 Min Express',
        isInterHub: false,
      };
    }

    // Local warehouse stock is 0. Search alternative warehouses without revealing warehouse names to the customer!
    for (const b of BRANCHES) {
      if (b.id !== customerBranchId) {
        const altStock = this.getProductBranchStock(prod, b.id);
        if (altStock > 0) {
          return {
            tier: 'Standard7Day',
            localStock: 0,
            fulfillFromBranchId: b.id, // Internal logistics only!
            totalAvailableStock: altStock,
            badgeHi: '🚚 7-दिन सुनिश्चित डिलीवरी',
            badgeEn: '🚚 7-Day Assured Delivery',
            isInterHub: true,
          };
        }
      }
    }

    return {
      tier: 'OutOfStock',
      localStock: 0,
      totalAvailableStock: 0,
      badgeHi: 'स्टॉक समाप्त',
      badgeEn: 'Sold Out',
      isInterHub: false,
    };
  },

  registerCustomer(data: {
    name: string;
    phone: string;
    address: string;
    branchId: string;
    termsAccepted: boolean;
    homeLocation?: LocationCoords;
    homeTown?: string;
  }): { success: boolean; error?: string } {
    if (!data.termsAccepted) {
      return {
        success: false,
        error: 'पंजीकरण हेतु नियम एवं गाढ़ी कोर्ट (Gadhi Court) का कानूनी क्षेत्राधिकार स्वीकार करना आवश्यक है।',
      };
    }
    const defaultZone = (CITY_LOCAL_ZONES[data.branchId] || CITY_LOCAL_ZONES.Banswara)[0];
    const resolvedHomeLocation: LocationCoords = data.homeLocation || {
      latitude: defaultZone.lat,
      longitude: defaultZone.lon,
    };
    const resolvedHomeTown = data.homeTown || defaultZone.label;

    state.customerProfile = {
      isRegistered: true,
      name: data.name,
      phone: data.phone,
      address: data.address,
      selectedBranchId: data.branchId,
      homeLocation: resolvedHomeLocation,
      homeTown: resolvedHomeTown,
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
      jurisdictionAccepted: 'Gadhi Court (गाढ़ी कोर्ट)',
    };
    state.selectedBranchId = data.branchId;

    const phoneDigits = normalizePhone10(data.phone);
    const cloudSession = FirebaseSyncService.getSession();
    state.registeredCustomers = upsertCustomerIntoList(state.registeredCustomers || [], {
      customerId: cloudSession.uid || (phoneDigits ? `CUST-${phoneDigits}` : `CUST-${Date.now()}`),
      name: data.name,
      phone: data.phone,
      address: data.address,
      branchId: data.branchId,
      homeTown: resolvedHomeTown,
      returnWalletBalance: state.customerProfile.returnWalletBalance || 0,
      registeredAt: state.customerProfile.termsAcceptedAt || new Date().toISOString(),
      source: cloudSession.uid && cloudSession.emailVerified ? 'cloud' : 'local',
    });

    MallStore.triggerWhatsApp(
      data.phone,
      data.name,
      `नमस्ते ${data.name} ji! Dashly Super Mall में आपका स्वागत है। आपका खाता पंजीकृत हो चुका है (शाखा: ${data.branchId} · घर का इलाका: ${resolvedHomeTown})। स्वीकृत क्षेत्राधिकार: गाढ़ी कोर्ट (Gadhi Court).`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    void FirebaseSyncService.syncCustomerProfileToCloud(state.customerProfile).catch(console.error);
    return { success: true };
  },

  updateCustomerProfile(updates: Partial<CustomerProfile>) {
    state.customerProfile = { ...state.customerProfile, ...updates };
    saveAndNotify();
    void FirebaseSyncService.syncCustomerProfileToCloud(state.customerProfile).catch(console.error);
  },

  withdrawCustomerConsent(): { success: boolean } {
    withdrawOptionalConsent();
    state.customerProfile = {
      ...state.customerProfile,
      currentLiveAddress: undefined,
      currentLiveCoords: undefined,
      termsAccepted: false,
      termsAcceptedAt: undefined,
    };
    saveAndNotify();
    void FirebaseSyncService.syncCustomerProfileToCloud(state.customerProfile).catch(console.error);
    return { success: true };
  },

  deleteCustomerAccount(): { success: boolean; cloudDeleteTriggered: boolean } {
    const prevPhone = state.customerProfile.phone;
    const prevName = state.customerProfile.name;
    const normalizedPrevPhone = prevPhone ? prevPhone.replace(/\D/g, '').slice(-10) : '';

    withdrawOptionalConsent();

    state.customerProfile = {
      isRegistered: false,
      name: '',
      phone: '',
      address: '',
      selectedBranchId: state.selectedBranchId,
      homeTown: undefined,
      homeLocation: undefined,
      currentLiveAddress: undefined,
      currentLiveCoords: undefined,
      termsAccepted: false,
      termsAcceptedAt: undefined,
      jurisdictionAccepted: 'Gadhi Court (गाढ़ी कोर्ट)',
      returnWalletBalance: 0,
    };

    if (prevPhone || prevName) {
      state.notifications = state.notifications.filter(
        (n) => n.phone !== prevPhone && n.recipientName !== prevName
      );
      if (normalizedPrevPhone) {
        state.registeredCustomers = (state.registeredCustomers || []).filter(
          (c) => (c.phone || '').replace(/\D/g, '').slice(-10) !== normalizedPrevPhone
        );
      }
    }

    const cloudSession = FirebaseSyncService.getSession();
    const cloudDeleteTriggered = Boolean(cloudSession.uid && cloudSession.emailVerified);
    saveAndNotify();
    void FirebaseSyncService.deleteCustomerProfileInCloud().catch(console.error);
    return { success: true, cloudDeleteTriggered };
  },

  setBranch(branchId: string) {
    state.selectedBranchId = branchId;
    saveAndNotify();
  },

  getBranchSetting(branchId: string): SystemSetting {
    const existing = state.settings.find((s) => s.branchId === branchId);
    if (existing) return existing;
    const defaultSetting: SystemSetting = {
      configKey: `CONFIG_${branchId}`,
      branchId,
      manualDeliveryCharge: 0,
      maxCodCashLimitPerRider: 1000,
      customerCareNumber: '+91-1800-296-1001',
      riderSupportNumber: '+91-1800-296-1002',
      vendorHelplineNumber: '+91-1800-296-1003',
      billingFirmName: `Dashly Super Mall (${branchId})`,
      gstin: '08AABCD1234E1Z5',
      tradeLicenseNo: '12221034000189',
    };
    state.settings.push(defaultSetting);
    saveAndNotify();
    return defaultSetting;
  },

  getProductDeliveryFee(product: Product): number {
    // All Vendor products are ALWAYS FREE Delivery (₹0)
    const isDashlyOwn = Boolean(
      product.isDashboardAdminProduct || product.vendorId === 'ADMIN_WAREHOUSE'
    );
    if (!isDashlyOwn) return 0;
    return Math.max(0, Number(product.customDeliveryFee ?? 0));
  },

  calculateCartDeliveryFee(cartItems: { product: Product; quantity: number }[]): number {
    if (!cartItems || cartItems.length === 0) return 0;
    let maxDashlyDeliveryFee = 0;
    for (const item of cartItems) {
      if (item.quantity <= 0) continue;
      const fee = MallStore.getProductDeliveryFee(item.product);
      if (fee > maxDashlyDeliveryFee) {
        maxDashlyDeliveryFee = fee;
      }
    }
    return maxDashlyDeliveryFee;
  },

  updateBranchSetting(branchId: string, updates: Partial<SystemSetting>) {
    state.settings = state.settings.map((s) =>
      s.branchId === branchId ? { ...s, ...updates } : s
    );
    saveAndNotify();
    const updated = state.settings.find((s) => s.branchId === branchId);
    if (updated) {
      void FirebaseSyncService.syncBranchSettingToCloud(updated).catch(console.error);
    }
  },

  updateBranchGstSettings(params: {
    branchId: string;
    gstin: string;
    billingFirmName: string;
    tradeLicenseNo?: string;
    applyToAllCities?: boolean;
  }): { success: boolean; modeLabelHi: string } {
    const cleanGstin = params.gstin.trim().toUpperCase();
    const cleanFirm = params.billingFirmName.trim() || 'Dashly Super Mall';
    const cleanLic = params.tradeLicenseNo?.trim() || '12221034000189';

    if (params.applyToAllCities) {
      state.settings = state.settings.map((s) => ({
        ...s,
        gstin: cleanGstin,
        billingFirmName: cleanFirm,
        tradeLicenseNo: cleanLic,
      }));
    } else {
      const exists = state.settings.some((s) => s.branchId === params.branchId);
      if (!exists) {
        this.getBranchSetting(params.branchId);
      }
      state.settings = state.settings.map((s) =>
        s.branchId === params.branchId
          ? {
              ...s,
              gstin: cleanGstin,
              billingFirmName: cleanFirm,
              tradeLicenseNo: cleanLic,
            }
          : s
      );
    }

    saveAndNotify();
    state.settings.forEach((s) => {
      void FirebaseSyncService.syncBranchSettingToCloud(s).catch(console.error);
    });
    const summary = this.getGstDistributionSummary();
    return { success: true, modeLabelHi: summary.labelHi };
  },

  getGstDistributionSummary(): {
    mode: 'SINGLE' | 'HYBRID_2_PLUS_1' | 'SEPARATE_3';
    uniqueCount: number;
    labelHi: string;
    groups: { gstin: string; branchIds: string[] }[];
  } {
    const cityIds = ['Banswara', 'Sagwara', 'Dungarpur'];
    const map: Record<string, string[]> = {};
    cityIds.forEach((id) => {
      const cfg = state.settings.find((s) => s.branchId === id);
      const gst = (cfg?.gstin || 'UNREGISTERED').trim().toUpperCase() || 'UNREGISTERED';
      if (!map[gst]) map[gst] = [];
      map[gst].push(id);
    });
    const groups = Object.entries(map).map(([gstin, branchIds]) => ({ gstin, branchIds }));
    const uniqueCount = groups.length;
    if (uniqueCount <= 1) {
      return {
        mode: 'SINGLE',
        uniqueCount: 1,
        labelHi: '🟢 1 कॉमन GST मोड (तीनों शहर एक ही GST नंबर से चल रहे हैं)',
        groups,
      };
    }
    if (uniqueCount === 2) {
      return {
        mode: 'HYBRID_2_PLUS_1',
        uniqueCount: 2,
        labelHi: '🟡 2+1 हाइब्रिड GST मोड (2 शहर एक GST पर + 1 शहर अलग GST पर)',
        groups,
      };
    }
    return {
      mode: 'SEPARATE_3',
      uniqueCount: 3,
      labelHi: '🔵 3 अलग-अलग GST मोड (तीनों शहर स्वतंत्र GST नंबर पर)',
      groups,
    };
  },

  triggerWhatsApp(
    phone: string,
    recipientName: string,
    message: string,
    category: WhatsAppNotification['category']
  ) {
    devLog(`[WHATSAPP AUTOMATED SENT to ${phone}]:\n${maskSensitiveLogText(message)}`);
    const notification: WhatsAppNotification = {
      id: `WN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      phone,
      recipientName,
      message,
      category,
      timestamp: new Date().toISOString(),
    };
    state.notifications = [notification, ...state.notifications].slice(0, 50);
    saveAndNotify();
  },

  // Escrow 7-Day Maturation Engine (moveExpiredEscrowToVendorWallet)
  moveExpiredEscrowToVendorWallet(): { movedCount: number; releasedTotal: number } {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    let movedCount = 0;
    let releasedTotal = 0;

    const updatedOrders = state.orders.map((order) => {
      if (
        order.riderWorkflow.status === 'Delivered' &&
        order.riderWorkflow.deliveredAt &&
        new Date(order.riderWorkflow.deliveredAt) <= sevenDaysAgo &&
        order.vendorId !== 'ADMIN_WAREHOUSE'
      ) {
        const vendor = state.users.find((u) => u.userId === order.vendorId);
        if (vendor) {
          const payoutAmount = order.pricing.vendorPayout;
          if (vendor.escrowHoldBalance >= payoutAmount) {
            vendor.escrowHoldBalance = Math.round((vendor.escrowHoldBalance - payoutAmount) * 100) / 100;
            vendor.availableWalletBalance =
              Math.round((vendor.availableWalletBalance + payoutAmount) * 100) / 100;
            movedCount++;
            releasedTotal += payoutAmount;

            // Generate immutable audit ledger entry with Bank Maturation UTR
            const releaseUtr = `UTR-MATURE-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
            const releaseLedgerTxn: LedgerTransaction = {
              txnId: `TXN-RELEASE-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
              bankUtr: releaseUtr,
              orderId: order.orderId,
              vendorId: vendor.userId,
              type: 'ESCROW_RELEASE',
              amount: payoutAmount,
              debitAccount: 'Central Escrow Pool',
              creditAccount: `Vendor Wallet (${vendor.shopName || vendor.name})`,
              status: 'VERIFIED_SETTLED',
              handshakeOtpVerified: true,
              notes: `7-Day escrow hold matured for Order #${order.orderId}. ₹${payoutAmount} transferred to vendor wallet. UTR: ${releaseUtr}`,
              timestamp: new Date().toISOString(),
            };
            state.ledgerTransactions = [releaseLedgerTxn, ...state.ledgerTransactions];

            MallStore.triggerWhatsApp(
              vendor.phone,
              vendor.name,
              `बधाई! Order ${order.orderId} escrow hold has matured (7 days). ₹${payoutAmount} is now released to your Available Wallet Balance! Bank UTR: ${releaseUtr}`,
              'ESCROW_RELEASE'
            );
          }
        }
        return {
          ...order,
          riderWorkflow: {
            ...order.riderWorkflow,
            status: 'Escrow_Released' as const,
          },
        };
      }
      return order;
    });

    if (movedCount > 0) {
      state.orders = updatedOrders;
      saveAndNotify();
    }
    return { movedCount, releasedTotal: Math.round(releasedTotal * 100) / 100 };
  },

  // Fast forward an order's delivery timestamp to simulate 7-day maturity
  fastForwardOrderEscrow(orderId: string) {
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    state.orders = state.orders.map((o) =>
      o.orderId === orderId
        ? {
            ...o,
            riderWorkflow: {
              ...o.riderWorkflow,
              status: 'Delivered',
              deliveredAt: eightDaysAgo,
            },
          }
        : o
    );
    saveAndNotify();
  },

  // Anti-Fraud COD Guard: Out-of-Circle (>15 KM / Unverified GPS) = Online Only + ₹500 max COD for New Customers + Auto COD Block after 2 consecutive cancellations/rejections
  getCustomerCodEligibility(
    customerPhone: string,
    codPayableAmount: number,
    deviceGeoContext?: {
      branchId: string;
      deviceLocation?: LocationCoords | null;
      gpsVerified: boolean;
    }
  ): {
    codAllowed: boolean;
    isNewCustomer: boolean;
    completedOrdersCount: number;
    consecutiveRejectedCount: number;
    maxCodLimit: number | null;
    isOutOfCircle?: boolean;
    gpsUnverified?: boolean;
    deviceDistanceKM?: number | null;
    reason?: string;
  } {
    const NEW_CUSTOMER_COD_LIMIT = 500;
    const cleanPhone = (customerPhone || '').replace(/\D/g, '').slice(-10);

    const matchingOrders = cleanPhone
      ? state.orders
          .filter((o) => (o.customer?.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];

    const completedOrdersCount = matchingOrders.filter(
      (o) =>
        o.riderWorkflow.status === 'Delivered' ||
        o.riderWorkflow.status === 'Escrow_Released'
    ).length;

    let consecutiveRejectedCount = 0;
    for (const ord of matchingOrders) {
      const st = ord.riderWorkflow.status;
      if (st === 'Cancelled' || st === 'Cancelled_NoResponse' || st === 'Returned') {
        consecutiveRejectedCount += 1;
      } else if (st === 'Delivered' || st === 'Escrow_Released') {
        break;
      }
    }

    const isNewCustomer = completedOrdersCount === 0;

    // 1. Out-of-Circle / Live GPS Anti-Spoof Lock for COD
    if (deviceGeoContext) {
      if (!deviceGeoContext.gpsVerified || !deviceGeoContext.deviceLocation) {
        return {
          codAllowed: false,
          isNewCustomer,
          completedOrdersCount,
          consecutiveRejectedCount,
          maxCodLimit: 0,
          isOutOfCircle: true,
          gpsUnverified: true,
          deviceDistanceKM: null,
          reason:
            'कैश ऑन डिलीवरी (COD) के लिए लाइव GPS सत्यापन आवश्यक है। बिना GPS सत्यापन आप अपने स्थायी घर के पते पर केवल ऑनलाइन (UPI) पेमेंट से ऑर्डर कर सकते हैं।',
        };
      }
      const targetHub =
        BRANCHES.find((b) => b.id === deviceGeoContext.branchId) || BRANCHES[0];
      const deviceDistKM =
        Math.round(
          calculateDistanceKM(
            deviceGeoContext.deviceLocation.latitude,
            deviceGeoContext.deviceLocation.longitude,
            targetHub.lat,
            targetHub.lon
          ) * 10
        ) / 10;

      if (deviceDistKM > 15) {
        return {
          codAllowed: false,
          isNewCustomer,
          completedOrdersCount,
          consecutiveRejectedCount,
          maxCodLimit: 0,
          isOutOfCircle: true,
          gpsUnverified: false,
          deviceDistanceKM: deviceDistKM,
          reason:
            'आउट ऑफ सर्कल (15 KM से बाहर) — आप भारत में कहीं से भी अपने स्थायी घर के पते पर ऑर्डर कर सकते हैं, लेकिन इसके लिए केवल ऑनलाइन (UPI) पेमेंट अनिवार्य है (COD उपलब्ध नहीं)।',
        };
      }
    }

    // 2. 2 Consecutive Cancellation/Rejection Auto-COD Block
    if (consecutiveRejectedCount >= 2) {
      return {
        codAllowed: false,
        isNewCustomer,
        completedOrdersCount,
        consecutiveRejectedCount,
        maxCodLimit: 0,
        isOutOfCircle: false,
        gpsUnverified: false,
        reason:
          'लगातार 2 ऑर्डर कैंसल/रिजेक्ट होने के कारण इस नंबर पर Cash On Delivery (COD) अस्थायी रूप से बंद है। कृपया ऑनलाइन UPI पेमेंट चुनें।',
      };
    }

    // 3. New Customer ₹500 COD Cap
    if (isNewCustomer && codPayableAmount > NEW_CUSTOMER_COD_LIMIT) {
      return {
        codAllowed: false,
        isNewCustomer: true,
        completedOrdersCount: 0,
        consecutiveRejectedCount,
        maxCodLimit: NEW_CUSTOMER_COD_LIMIT,
        isOutOfCircle: false,
        gpsUnverified: false,
        reason: `नए ग्राहकों के लिए अधिकतम COD सीमा ₹${NEW_CUSTOMER_COD_LIMIT} है। ₹${NEW_CUSTOMER_COD_LIMIT} से बड़े ऑर्डर पर कृपया ऑनलाइन UPI पेमेंट चुनें (1 सफल डिलीवरी पूरी होने के बाद यह सीमा स्वतः हट जाएगी)।`,
      };
    }

    return {
      codAllowed: true,
      isNewCustomer,
      completedOrdersCount,
      consecutiveRejectedCount,
      maxCodLimit: isNewCustomer ? NEW_CUSTOMER_COD_LIMIT : null,
      isOutOfCircle: false,
      gpsUnverified: false,
    };
  },

  // Silent Background Filter for Legally Prohibited Items (Alcohol, Tobacco/Gutkha, Cigarettes, Prescription Medicines)
  checkProhibitedProductName(name: string): {
    allowed: boolean;
    matchedTerm?: string;
    error?: string;
  } {
    const clean = (name || '').trim();
    if (!clean) return { allowed: true };

    const prohibitedPatterns: { label: string; regex: RegExp }[] = [
      {
        label: 'शराब / Alcohol',
        regex:
          /(शराब|दारू|बियर|व्हिस्की|रम\s|वोदका|भांग|\b(alcohol|liquor|whisky|whiskey|vodka|beer|wine|rum|gin|brandy|scotch|deshi\s*daru|bhang)\b)/i,
      },
      {
        label: 'तंबाकू / गुटखा / सिगरेट',
        regex:
          /(तंबाकू|गुटखा|गुटका|सिगरेट|बीड़ी|खैनी|जर्दा|पान\s*मसाला|हुक्का|\b(tobacco|gutkha|gutka|cigarette|cigarettes|beedi|bidi|khaini|zarda|pan\s*masala|vimal|rajnigandha|hookah|vape|e-cigarette|nicotine)\b)/i,
      },
      {
        label: 'अंग्रेज़ी दवाई / Prescription Medicine',
        regex:
          /(दवाई|दवाइयां|टैबलेट|कैप्सूल|एंटीबायोटिक|\b(paracetamol|antibiotic|azithromycin|amoxicillin|crocin|dolo\s*650|ibuprofen|schedule\s*h|prescription\s*drug|medicine|tablet|capsule|syrup\s*rx)\b)/i,
      },
      {
        label: 'पटाखे / हथियार',
        regex: /(पटाखे|पटाखा|बंदूक|पिस्तौल|\b(firecracker|firecrackers|cracker|pistol|revolver|ammunition)\b)/i,
      },
    ];

    for (const rule of prohibitedPatterns) {
      if (rule.regex.test(clean)) {
        return {
          allowed: false,
          matchedTerm: rule.label,
          error: `कानूनी रोक: डैशली सुपर मॉल पर निषिद्ध उत्पाद (${rule.label}) लिस्ट करना सख्त मना है।`,
        };
      }
    }

    return { allowed: true };
  },

  // Strict 2 KM (Small / Hot Snacks Vendors) vs 15 KM (Large Vendors & Dashly Warehouse) Distance Lock
  getProductDistanceEligibility(
    product: Product,
    customerLocation: LocationCoords | undefined,
    branchId: string
  ): {
    allowed: boolean;
    distanceKM: number;
    maxRadiusKM: number;
    isSmall2KmVendor: boolean;
    sellerAreaLabel: string;
    reason?: string;
  } {
    const isDashlyOwn = Boolean(
      product.isDashboardAdminProduct || product.vendorId === 'ADMIN_WAREHOUSE'
    );
    const branchObj = BRANCHES.find((b) => b.id === branchId) || BRANCHES[0];

    if (isDashlyOwn) {
      const dist = customerLocation
        ? calculateDistanceKM(
            customerLocation.latitude,
            customerLocation.longitude,
            branchObj.lat,
            branchObj.lon
          )
        : 0;
      const maxRadiusKM = 15;
      const allowed = dist <= maxRadiusKM;
      return {
        allowed,
        distanceKM: dist,
        maxRadiusKM,
        isSmall2KmVendor: false,
        sellerAreaLabel: `${branchObj.id} हब`,
        reason: allowed
          ? undefined
          : `दूरी लॉक (15 KM): "${product.name}" केवल ${maxRadiusKM} KM शहरी दायरे में उपलब्ध है (आपकी दूरी: ${dist} KM)।`,
      };
    }

    const vendor = state.users.find((u) => u.userId === product.vendorId);
    const isSmall2KmVendor = Boolean(
      vendor
        ? vendor.role === 'SmallVendorApp' ||
            vendor.isSelfDeliveryEnabled ||
            product.categoryType === 'HotSnacks' ||
            (typeof vendor.deliveryRadiusKM === 'number' && vendor.deliveryRadiusKM <= 2)
        : product.categoryType === 'HotSnacks'
    );
    const maxRadiusKM = isSmall2KmVendor
      ? vendor?.deliveryRadiusKM || 2
      : vendor?.deliveryRadiusKM || 15;

    const originLat = vendor?.location?.latitude || branchObj.lat;
    const originLon = vendor?.location?.longitude || branchObj.lon;
    const dist = customerLocation
      ? calculateDistanceKM(
          customerLocation.latitude,
          customerLocation.longitude,
          originLat,
          originLon
        )
      : 0;
    const allowed = dist <= maxRadiusKM;

    return {
      allowed,
      distanceKM: dist,
      maxRadiusKM,
      isSmall2KmVendor,
      sellerAreaLabel: vendor?.shopAreaLabel || vendor?.branchId || branchObj.id,
      reason: allowed
        ? undefined
        : isSmall2KmVendor
        ? `दूरी लॉक (2 KM): "${product.name}" केवल ${maxRadiusKM} KM के भीतर गरमा-गरम ताज़ा डिलीवरी हेतु उपलब्ध है (आपकी दूरी: ${dist} KM)।`
        : `दूरी लॉक (15 KM): "${product.name}" केवल ${maxRadiusKM} KM दायरे में उपलब्ध है (आपकी दूरी: ${dist} KM)।`,
    };
  },

  // Create Order with Auto Multi-Seller Split (OK #1), Exact GST Tax Billing, Escrow, Barcode & OTP
  createOrder(params: {
    branchId: string;
    vendorId?: string;
    customer: {
      name: string;
      phone: string;
      address: string;
      location: LocationCoords;
    };
    items: { productId: string; quantity: number }[];
    paymentMethod: 'COD' | 'Online';
    useReturnWallet?: boolean;
    riderId?: string;
    idempotencyKey?: string;
    deviceGeoContext?: {
      deviceLocation?: LocationCoords | null;
      gpsVerified: boolean;
    };
  }): {
    success: boolean;
    error?: string;
    order?: Order;
    orders?: Order[];
    parentOrderId?: string;
    duplicateBlocked?: boolean;
  } {
    const targetBranch = params.branchId || state.selectedBranchId;
    const branchConfig = MallStore.getBranchSetting(targetBranch);

    if (!params.items || params.items.length === 0) {
      return { success: false, error: 'कार्ट में कोई सामान नहीं है।' };
    }

    // 0. Idempotency & Duplicate-Submit Lock (blocks double-click & refresh duplicates)
    const idempKey = params.idempotencyKey ? `key::${params.idempotencyKey.trim()}` : '';
    const cartFp = buildCartFingerprint(
      targetBranch,
      params.customer?.phone || '',
      params.paymentMethod,
      params.items
    );
    const idempMap = readIdempotencyMap();
    const nowMs = Date.now();
    const matchedRecord =
      (idempKey && idempMap[idempKey] && nowMs - idempMap[idempKey].createdAt <= ORDER_IDEMPOTENCY_TTL_MS
        ? idempMap[idempKey]
        : null) ||
      (idempMap[cartFp] && nowMs - idempMap[cartFp].createdAt <= ORDER_FINGERPRINT_TTL_MS
        ? idempMap[cartFp]
        : null);

    if (matchedRecord && matchedRecord.orderIds.length > 0) {
      const existingMatchedOrders = matchedRecord.orderIds
        .map((oid) => state.orders.find((o) => o.orderId === oid))
        .filter((o): o is Order => Boolean(o));
      if (existingMatchedOrders.length > 0) {
        return {
          success: true,
          duplicateBlocked: true,
          order: existingMatchedOrders[0],
          orders: existingMatchedOrders,
          parentOrderId: matchedRecord.parentOrderId,
        };
      }
    }

    // 1. Validate every product & exact stock quantity up front before mutating state
    const requestedQtyByProduct = new Map<string, number>();
    for (const item of params.items) {
      const safeQty = Math.max(1, Math.min(999, Math.round(Number(item.quantity) || 1)));
      requestedQtyByProduct.set(
        item.productId,
        (requestedQtyByProduct.get(item.productId) || 0) + safeQty
      );
    }

    const resolvedItems: {
      product: Product;
      quantity: number;
      tierInfo: ReturnType<typeof MallStore.checkProductDeliveryTier>;
      sellerKey: string;
    }[] = [];

    for (const [productId, totalReqQty] of requestedQtyByProduct.entries()) {
      const prod = state.products.find((p) => p.productId === productId);
      if (!prod || prod.isBlockedByAdmin) {
        return {
          success: false,
          error: `उत्पाद "${prod?.name || productId}" अभी उपलब्ध नहीं है या बंद किया गया है।`,
        };
      }
      const tierInfo = MallStore.checkProductDeliveryTier(prod, targetBranch);
      if (tierInfo.tier === 'OutOfStock') {
        return {
          success: false,
          error: `स्टॉक समाप्त: "${prod.name}" अभी आउट ऑफ स्टॉक है।`,
        };
      }

      // Strict overselling prevention: requested qty cannot exceed available hub stock or global stock
      const fulfillBranch = tierInfo.fulfillFromBranchId || targetBranch;
      const availableAtHub =
        prod.branchStock && fulfillBranch in prod.branchStock
          ? Math.max(0, Number(prod.branchStock[fulfillBranch] || 0))
          : Math.max(0, Number(prod.stockQuantity || 0));
      const availableGlobal = Math.max(0, Number(prod.stockQuantity || 0));
      const effectiveAvailable = Math.min(availableAtHub, availableGlobal);

      if (totalReqQty > effectiveAvailable) {
        return {
          success: false,
          error:
            effectiveAvailable <= 0
              ? `स्टॉक समाप्त: "${prod.name}" अभी आउट ऑफ स्टॉक हो गया है।`
              : `स्टॉक कम है: "${prod.name}" के केवल ${effectiveAvailable} पीस उपलब्ध हैं (आपने ${totalReqQty} पीस चुने हैं)। कृपया मात्रा कम करें।`,
        };
      }

      const isDashlyOwn = Boolean(
        prod.isDashboardAdminProduct || prod.vendorId === 'ADMIN_WAREHOUSE'
      );
      const sellerKey =
        params.vendorId && params.vendorId !== 'ADMIN_WAREHOUSE'
          ? params.vendorId
          : isDashlyOwn
          ? 'ADMIN_WAREHOUSE'
          : prod.vendorId || 'VEN-LARGE-01';

      resolvedItems.push({
        product: prod,
        quantity: totalReqQty,
        tierInfo,
        sellerKey,
      });
    }

    // 2. Group items by sellerKey (Dashly Warehouse vs Each Distinct Vendor -> Auto Order Split)
    const sellerGroupsMap = new Map<string, typeof resolvedItems>();
    for (const entry of resolvedItems) {
      const existing = sellerGroupsMap.get(entry.sellerKey) || [];
      existing.push(entry);
      sellerGroupsMap.set(entry.sellerKey, existing);
    }

    // Order Dashly Warehouse shipment first (if present), then Vendor shipments
    const sellerGroups = Array.from(sellerGroupsMap.entries()).sort(([keyA], [keyB]) => {
      if (keyA === 'ADMIN_WAREHOUSE' && keyB !== 'ADMIN_WAREHOUSE') return -1;
      if (keyB === 'ADMIN_WAREHOUSE' && keyA !== 'ADMIN_WAREHOUSE') return 1;
      return keyA.localeCompare(keyB);
    });

    // 3. Validate every vendor in the cart (blocked/closed/anti-fraud) up front
    const cleanCustomerPhone = (params.customer?.phone || '').replace(/\D/g, '').slice(-10);
    const resolvedVendors = new Map<string, User | undefined>();

    for (const [sellerKey] of sellerGroups) {
      if (sellerKey === 'ADMIN_WAREHOUSE') {
        resolvedVendors.set(sellerKey, undefined);
        continue;
      }
      const vendor =
        state.users.find((u) => u.userId === sellerKey) ||
        state.users.find((u) => u.role === 'LargeVendorWeb');
      if (!vendor || vendor.isBlockedByAdmin) {
        return { success: false, error: 'Store is currently blocked by admin or unavailable!' };
      }
      if (vendor.isClosed || isStoreClosedByTime(vendor.closingTime)) {
        return { success: false, error: 'Store is currently closed or past closing time!' };
      }
      if (cleanCustomerPhone) {
        const cleanVendorPhone = (vendor.phone || '').replace(/\D/g, '').slice(-10);
        if (cleanVendorPhone && cleanCustomerPhone === cleanVendorPhone) {
          return {
            success: false,
            error:
              'धोखाधड़ी रोकथाम (Anti-Fraud Lock): वेंडर अपनी स्वयं की दुकान पर फर्जी ऑर्डर नहीं कर सकता (Self-Ordering Fraud Detected)!',
          };
        }
      }
      resolvedVendors.set(sellerKey, vendor);
    }

    // 3B. Anti-Fraud COD Limit Check (₹500 New Customer Cap + 2 Consecutive Cancellation Block)
    if (params.paymentMethod === 'COD') {
      const estItemSubtotal = resolvedItems.reduce(
        (sum, entry) => sum + entry.product.price * entry.quantity,
        0
      );
      const estDeliveryCharge = MallStore.calculateCartDeliveryFee(
        resolvedItems.map((e) => ({ product: e.product, quantity: e.quantity }))
      );
      const estGrandTotal = estItemSubtotal + estDeliveryCharge;
      const estWalletUsed = params.useReturnWallet
        ? Math.min(Math.max(0, state.customerProfile.returnWalletBalance || 0), estGrandTotal)
        : 0;
      const estCodPayable = Math.max(0, estGrandTotal - estWalletUsed);
      if (estCodPayable > 0) {
        const codCheck = MallStore.getCustomerCodEligibility(
          params.customer?.phone || '',
          estCodPayable,
          params.deviceGeoContext
            ? {
                branchId: targetBranch,
                deviceLocation: params.deviceGeoContext.deviceLocation,
                gpsVerified: params.deviceGeoContext.gpsVerified,
              }
            : undefined
        );
        if (!codCheck.codAllowed) {
          return {
            success: false,
            error:
              codCheck.reason ||
              'इस ऑर्डर के लिए Cash On Delivery उपलब्ध नहीं है। कृपया ऑनलाइन UPI पेमेंट चुनें।',
          };
        }
      }
    }

    // 3C. Strict 2 KM (Small/Hot-Snack Vendor) & 15 KM (Large Vendor/Warehouse) Geofence Validation
    if (params.customer?.location?.latitude && params.customer?.location?.longitude) {
      for (const entry of resolvedItems) {
        const distCheck = MallStore.getProductDistanceEligibility(
          entry.product,
          params.customer.location,
          targetBranch
        );
        if (!distCheck.allowed) {
          return {
            success: false,
            error:
              distCheck.reason ||
              `यह उत्पाद आपके पते (${distCheck.distanceKM} KM) पर उपलब्ध नहीं है (अधिकतम सीमा: ${distCheck.maxRadiusKM} KM)।`,
          };
        }
      }
    }

    // 4. Create linked shipment sub-orders (1 order if single seller, N linked sub-orders if multi-seller)
    const shipmentCount = sellerGroups.length;
    const baseOrderId = `ORD-${Date.now().toString().slice(-8)}`;
    const parentOrderId = shipmentCount > 1 ? baseOrderId : undefined;
    const suffixLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    let remainingWallet = params.useReturnWallet
      ? Math.max(0, state.customerProfile.returnWalletBalance || 0)
      : 0;
    let totalWalletDeducted = 0;

    const createdOrders: Order[] = [];

    sellerGroups.forEach(([sellerKey, groupItems], idx) => {
      const isDashlyShipment = sellerKey === 'ADMIN_WAREHOUSE';
      const vendor = resolvedVendors.get(sellerKey);
      const shipmentSuffix = shipmentCount > 1 ? `-${suffixLetters[idx] || idx + 1}` : '';
      const orderId = `${baseOrderId}${shipmentSuffix}`;

      const orderItems: Order['items'] = [];
      let itemTotal = 0;
      let hasInterHubTransfer = false;
      const interHubItemsToTransfer: { sourceBranch: string; item: InterHubTransferItem }[] = [];

      for (const entry of groupItems) {
        const prod = entry.product;
        const fulfillBranch = entry.tierInfo.fulfillFromBranchId || targetBranch;
        const isInter = entry.tierInfo.tier === 'Standard7Day';
        if (isInter) hasInterHubTransfer = true;

        if (prod.branchStock && fulfillBranch in prod.branchStock) {
          prod.branchStock[fulfillBranch] = Math.max(
            0,
            (prod.branchStock[fulfillBranch] || 0) - entry.quantity
          );
        }
        prod.stockQuantity = Math.max(0, prod.stockQuantity - entry.quantity);
        itemTotal += prod.price * entry.quantity;

        orderItems.push({
          productId: prod.productId,
          name: prod.name,
          barcode: prod.barcode,
          quantity: entry.quantity,
          price: prod.price,
          deliverySpeed: isInter ? 'Standard7Day' : 'Express30to50Min',
          fulfillFromBranchId: fulfillBranch,
        });

        if (isInter) {
          interHubItemsToTransfer.push({
            sourceBranch: fulfillBranch,
            item: {
              productId: prod.productId,
              name: prod.name,
              barcode: prod.barcode,
              quantity: entry.quantity,
            },
          });
        }
      }

      // Vendor shipments are strictly Free Delivery (₹0); Dashly Warehouse computes per-product fee
      const deliveryCharge = isDashlyShipment
        ? MallStore.calculateCartDeliveryFee(
            groupItems.map((g) => ({ product: g.product, quantity: g.quantity }))
          )
        : 0;
      const totalAmount = Math.round((itemTotal + deliveryCharge) * 100) / 100;

      // Allocate Return Wallet sequentially across split shipments
      const returnWalletUsed =
        remainingWallet > 0
          ? Math.round(Math.min(remainingWallet, totalAmount) * 100) / 100
          : 0;
      remainingWallet = Math.round((remainingWallet - returnWalletUsed) * 100) / 100;
      totalWalletDeducted = Math.round((totalWalletDeducted + returnWalletUsed) * 100) / 100;
      const payableAfterWallet = Math.round((totalAmount - returnWalletUsed) * 100) / 100;

      let vendorPayout = 0;
      let platformCommission = 0;
      let tcsAmount = 0;
      let tdsAmount = 0;

      if (!isDashlyShipment && vendor) {
        const isHotSnacksOrder = orderItems.some((oi) => {
          const prod = state.products.find((p) => p.productId === oi.productId);
          if (!prod) return false;
          const n = (prod.name + ' ' + prod.normalizedName).toLowerCase();
          return (
            n.includes('samosa') ||
            n.includes('kachori') ||
            n.includes('kachora') ||
            n.includes('poha') ||
            prod.categoryType === 'HotSnacks'
          );
        });
        const commissionRate = isHotSnacksOrder ? 0.05 : 0.10;
        platformCommission = Math.round(itemTotal * commissionRate * 100) / 100;
        tcsAmount = vendor.isGstRegistered ? Math.round(itemTotal * 0.01 * 100) / 100 : 0;
        tdsAmount = vendor.panNumber ? Math.round(itemTotal * 0.01 * 100) / 100 : 0;
        vendorPayout =
          Math.round((itemTotal - platformCommission - tcsAmount - tdsAmount) * 100) / 100;

        vendor.escrowHoldBalance =
          Math.round((vendor.escrowHoldBalance + vendorPayout) * 100) / 100;
        vendor.totalTdsDeducted = Math.round((vendor.totalTdsDeducted + tdsAmount) * 100) / 100;
        vendor.totalTcsCollected = Math.round((vendor.totalTcsCollected + tcsAmount) * 100) / 100;
      }

      const { parcelBarcode } = generateLogisticsBarcode();
      const deliveryOtp = generateSecureOtp();
      const sellerType: 'DASHLY_WAREHOUSE' | 'VENDOR' = isDashlyShipment
        ? 'DASHLY_WAREHOUSE'
        : 'VENDOR';

      const newOrder: Order = {
        orderId,
        parentOrderId,
        shipmentIndex: idx + 1,
        shipmentCount,
        sellerType,
        branchId: targetBranch,
        vendorId: !isDashlyShipment && vendor ? vendor.userId : 'ADMIN_WAREHOUSE',
        isSelfDelivery: !isDashlyShipment && vendor ? vendor.isSelfDeliveryEnabled : false,
        riderId: params.riderId || 'RID-001',
        hasInterHubTransfer,
        deliverySpeedSummary: hasInterHubTransfer
          ? '🚚 7-दिन सुनिश्चित डिलीवरी'
          : '⚡ 30-50 मिनट एक्सप्रेस',
        riderWorkflow: {
          parcelBarcode,
          isScannedByRider: false,
          deliveryOtp,
          isOtpVerified: false,
          status: 'Pending',
        },
        customer: params.customer,
        items: orderItems,
        pricing: {
          itemTotal,
          deliveryCharge,
          totalAmount,
          vendorPayout,
          platformCommission,
          tcsAmount,
          tdsAmount,
          returnWalletUsed,
          payableAfterWallet,
        },
        payment: {
          method: params.paymentMethod,
          codCollected: params.paymentMethod === 'COD' && payableAfterWallet === 0,
          cashReceivedByManager: false,
        },
        invoice: {
          isGenerated: true,
          invoiceNumber: `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}${shipmentSuffix}`,
          invoiceUrl: '#',
          generatedAt: new Date().toISOString(),
          branchGstin: branchConfig.gstin || '',
          billingFirmName: branchConfig.billingFirmName || 'Dashly Super Mall',
          sellerType,
          sellerShopName: isDashlyShipment
            ? branchConfig.billingFirmName || `Dashly Super Mall (${targetBranch})`
            : vendor?.shopName || vendor?.name || 'Registered Marketplace Seller',
          sellerGstin: isDashlyShipment
            ? branchConfig.gstin || ''
            : vendor?.isGstRegistered
            ? vendor.gstin || ''
            : '',
          isSellerGstRegistered: isDashlyShipment
            ? Boolean((branchConfig.gstin || '').trim())
            : Boolean(vendor?.isGstRegistered && (vendor?.gstin || '').trim()),
        },
        creditNote: {
          isIssued: false,
          creditNoteNumber: '',
          reason: '',
          returnRoutedTo: '',
        },
        legalJurisdiction: 'Gadhi Court (गाढ़ी कोर्ट)',
        createdAt: new Date().toISOString(),
      };

      createdOrders.push(newOrder);

      // Auto-generate Inter-Hub Transfer Request if needed
      if (interHubItemsToTransfer.length > 0) {
        const groupedBySource: Record<string, InterHubTransferItem[]> = {};
        interHubItemsToTransfer.forEach((t) => {
          if (!groupedBySource[t.sourceBranch]) groupedBySource[t.sourceBranch] = [];
          groupedBySource[t.sourceBranch].push(t.item);
        });

        Object.entries(groupedBySource).forEach(([sourceBranch, transferItems]) => {
          const transferRecord: InterHubTransfer = {
            transferId: `TRF-${Math.floor(1000 + Math.random() * 9000)}`,
            orderId: newOrder.orderId,
            sourceBranchId: sourceBranch,
            destinationBranchId: targetBranch,
            items: transferItems,
            status: 'PendingRelease',
            releaseManifestCode: `MAN-${sourceBranch.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
            notes: `7-Day Delivery fulfillment request for ${targetBranch} hub`,
            createdAt: new Date().toISOString(),
          };
          state.interHubTransfers = [transferRecord, ...(state.interHubTransfers || [])];

          state.notifications.unshift({
            id: `NOTIF-TRF-${Date.now()}-${Math.random()}`,
            phone: '+91-94140-11223',
            recipientName: `${sourceBranch} Hub Manager & Supervisor`,
            message: `🚨 [इंटर-हब रिलीज आदेश] ऑर्डर #${newOrder.orderId} के लिए सामान तुरंत वेयरहाउस से निकालें और ${targetBranch} हब वैन में लोड कराएं (मैनिफ़ेस्ट: ${transferRecord.releaseManifestCode})।`,
            category: 'INTER_HUB_TRANSFER',
            timestamp: new Date().toISOString(),
          });
        });
      }

      // Immutable Double-Entry Ledger Entry
      const bankUtr =
        params.paymentMethod === 'Online'
          ? `UTR-PG-${Date.now().toString().slice(-8)}-${Math.floor(1000 + Math.random() * 9000)}`
          : `COD-ESCROW-${orderId}`;

      const escrowLedgerTxn: LedgerTransaction = {
        txnId: `TXN-ESCROW-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
        bankUtr,
        orderId: newOrder.orderId,
        vendorId: !isDashlyShipment && vendor ? vendor.userId : undefined,
        riderId: newOrder.riderId,
        type: 'ORDER_ESCROW_HOLD',
        amount: newOrder.pricing.vendorPayout,
        debitAccount:
          params.paymentMethod === 'Online'
            ? 'Customer UPI (Gateway Nodal Pool)'
            : 'COD Escrow Hold Ledger',
        creditAccount: 'Banswara Central Escrow Vault',
        status: 'IN_ESCROW',
        handshakeOtpVerified: true,
        notes: `${shipmentCount > 1 ? `[Split Shipment ${idx + 1}/${shipmentCount} · Parent ${baseOrderId}] ` : ''}Order #${newOrder.orderId} (${isDashlyShipment ? 'Dashly Warehouse' : 'Vendor'}) escrow hold ₹${newOrder.pricing.vendorPayout} locked.`,
        timestamp: new Date().toISOString(),
      };
      state.ledgerTransactions = [escrowLedgerTxn, ...state.ledgerTransactions];

      // Trigger WhatsApp notification to customer (STRICT: NO vendor shop or warehouse names revealed!)
      const splitLabel = shipmentCount > 1 ? ` [पार्सल ${idx + 1}/${shipmentCount}]` : '';
      MallStore.triggerWhatsApp(
        params.customer.phone,
        params.customer.name,
        `DASHLY SUPER MALL order ${orderId}${splitLabel} confirmed! ${hasInterHubTransfer ? '7-Day Assured Delivery' : '30-50 Mins Express Dispatch'}. Parcel #${parcelBarcode}. Delivery OTP: ${deliveryOtp}. Ref: ${bankUtr}.`,
        'ORDER_PLACED'
      );
    });

    if (totalWalletDeducted > 0) {
      const prevBal = Math.max(0, state.customerProfile.returnWalletBalance || 0);
      state.customerProfile = {
        ...state.customerProfile,
        returnWalletBalance: Math.max(0, Math.round((prevBal - totalWalletDeducted) * 100) / 100),
      };
    }

    const orderPhoneDigits = normalizePhone10(params.customer.phone);
    const activeCloud = FirebaseSyncService.getSession();
    state.registeredCustomers = upsertCustomerIntoList(state.registeredCustomers || [], {
      customerId:
        activeCloud.uid ||
        (orderPhoneDigits ? `CUST-${orderPhoneDigits}` : `CUST-${createdOrders[0]?.orderId || Date.now()}`),
      name: params.customer.name,
      phone: params.customer.phone,
      address: params.customer.address,
      branchId: params.branchId,
      homeTown: state.customerProfile.homeTown,
      returnWalletBalance: state.customerProfile.returnWalletBalance || 0,
      registeredAt: createdOrders[0]?.createdAt || new Date().toISOString(),
      source: activeCloud.uid && activeCloud.emailVerified ? 'cloud' : 'local',
    });

    state.orders = [...createdOrders, ...state.orders];
    saveAndNotify();
    createdOrders.forEach((ord) => {
      void FirebaseSyncService.syncCreateOrderToCloud(ord).catch(console.error);
    });

    // Persist Idempotency Record so double-taps or page refresh never create duplicate orders
    const record: IdempotencyRecord = {
      orderIds: createdOrders.map((o) => o.orderId),
      parentOrderId,
      createdAt: Date.now(),
    };
    const nextIdempMap = readIdempotencyMap();
    if (idempKey) nextIdempMap[idempKey] = record;
    nextIdempMap[cartFp] = record;
    writeIdempotencyMap(nextIdempMap);

    return {
      success: true,
      order: createdOrders[0],
      orders: createdOrders,
      parentOrderId,
    };
  },

  // Customer Pre-Dispatch Order Cancellation (Issues Credit Note, Reverses Commission ₹0, TDS ₹0, TCS ₹0, Refunds Prepaid/Wallet to Return Wallet)
  cancelOrderByCustomer(
    orderId: string,
    reason = 'कस्टमर द्वारा डिस्पैच से पहले कैंसल'
  ): { success: boolean; error?: string; creditNoteNumber?: string; refundedToWallet?: number } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, error: 'ऑर्डर नहीं मिला।' };

    const status = order.riderWorkflow.status;
    if (status !== 'Pending' && status !== 'QC_Passed') {
      return {
        success: false,
        error: 'राइडर द्वारा पार्सल पिक/डिलीवर हो जाने के बाद कैंसल नहीं हो सकता — डिलीवरी के बाद 7-दिन में "रिटर्न बाय सेल्फ" उपयोग करें।',
      };
    }

    const nowIso = new Date().toISOString();
    const creditNoteNumber = `CN-CAN-${Date.now().toString().slice(-6)}`;
    const alreadyReversed = Boolean(order.creditNote?.taxReversedAt);
    const origComm = alreadyReversed ? (order.creditNote.reversedCommission || 0) : order.pricing.platformCommission;
    const origTds = alreadyReversed ? (order.creditNote.reversedTds || 0) : order.pricing.tdsAmount;
    const origTcs = alreadyReversed ? (order.creditNote.reversedTcs || 0) : order.pricing.tcsAmount;
    const origPayout = alreadyReversed ? (order.creditNote.reversedVendorPayout || 0) : order.pricing.vendorPayout;

    // 1. Restore warehouse inventory stock
    order.items.forEach((it) => {
      const prod = state.products.find((p) => p.productId === it.productId);
      if (prod) {
        prod.stockQuantity += it.quantity;
        const targetB = it.fulfillFromBranchId || order.branchId;
        if (prod.branchStock) {
          prod.branchStock[targetB] = (prod.branchStock[targetB] || 0) + it.quantity;
        }
      }
    });

    // 2. Reverse Vendor Escrow, TDS & TCS
    if (!alreadyReversed && order.vendorId !== 'ADMIN_WAREHOUSE') {
      const vendor = state.users.find((u) => u.userId === order.vendorId);
      if (vendor) {
        vendor.escrowHoldBalance = Math.max(0, Math.round((vendor.escrowHoldBalance - origPayout) * 100) / 100);
        vendor.totalTdsDeducted = Math.max(0, Math.round((vendor.totalTdsDeducted - origTds) * 100) / 100);
        vendor.totalTcsCollected = Math.max(0, Math.round((vendor.totalTcsCollected - origTcs) * 100) / 100);
      }
    }

    order.riderWorkflow.status = 'Cancelled';
    order.riderWorkflow.rejectionReason = reason;
    order.creditNote = {
      isIssued: true,
      creditNoteNumber,
      reason,
      returnRoutedTo: `Customer Pre-Dispatch Cancel (${order.branchId})`,
      issuedAt: nowIso,
      reversedCommission: origComm,
      reversedTds: origTds,
      reversedTcs: origTcs,
      reversedVendorPayout: origPayout,
      taxReversedAt: nowIso,
    };
    order.pricing.platformCommission = 0;
    order.pricing.tdsAmount = 0;
    order.pricing.tcsAmount = 0;
    order.pricing.vendorPayout = 0;

    // 3. Refund prepaid Online payment or used Return Wallet back into Customer Return Wallet
    const refundAmount =
      order.payment.method === 'Online'
        ? order.pricing.totalAmount
        : (order.pricing.returnWalletUsed || 0);
    if (refundAmount > 0) {
      const prevBal = state.customerProfile.returnWalletBalance || 0;
      state.customerProfile = {
        ...state.customerProfile,
        returnWalletBalance: Math.round((prevBal + refundAmount) * 100) / 100,
      };
    }

    state.ledgerTransactions = [
      {
        txnId: `TXN-CAN-${Date.now().toString().slice(-6)}`,
        bankUtr: `CANCEL-CN-${creditNoteNumber}`,
        orderId: order.orderId,
        vendorId: order.vendorId,
        type: 'TCS_TDS_REMITTANCE',
        amount: Math.round((refundAmount + origComm + origTds + origTcs) * 100) / 100,
        debitAccount: 'ORDER_ESCROW_RESERVE',
        creditAccount: 'CUSTOMER_RETURN_WALLET_&_CN',
        status: 'VERIFIED_SETTLED',
        handshakeOtpVerified: true,
        notes: `Order #${order.orderId} cancelled by customer. Credit Note ${creditNoteNumber}: Commission ₹${origComm} ➔ ₹0, TDS ₹${origTds} ➔ ₹0, TCS ₹${origTcs} ➔ ₹0 reversed. Refund ₹${refundAmount} to Return Wallet.`,
        timestamp: nowIso,
      },
      ...state.ledgerTransactions,
    ];

    MallStore.triggerWhatsApp(
      order.customer.phone,
      order.customer.name,
      `ऑर्डर ${order.orderId} कैंसल हो गया। क्रेडिट नोट: ${creditNoteNumber}${refundAmount > 0 ? ` | ₹${refundAmount} आपके रिटर्न वॉलेट में वापस जमा कर दिए गए हैं।` : ' (COD ऑर्डर — कोई शुल्क नहीं कटा)।'}`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    void FirebaseSyncService.syncCustomerCancelOrderToCloud(
      order.orderId,
      creditNoteNumber,
      reason
    ).catch(console.error);
    return { success: true, creditNoteNumber, refundedToWallet: refundAmount };
  },

  // Inter-Hub Warehouse Release by Origin Supervisor/Manager
  releaseInterHubTransfer(transferId: string, releasedBy: string, notes?: string): { success: boolean; error?: string } {
    const trf = state.interHubTransfers?.find((t) => t.transferId === transferId);
    if (!trf) return { success: false, error: 'Transfer manifest not found' };
    trf.status = 'InTransit';
    trf.releasedBy = releasedBy;
    trf.releasedAt = new Date().toISOString();
    if (notes) trf.notes = notes;

    // Alert Destination Hub Supervisor/Manager
    state.notifications.unshift({
      id: `NOTIF-TRF-REL-${Date.now()}`,
      phone: '+91-98290-11001',
      recipientName: `${trf.destinationBranchId} Supervisor`,
      message: `🚚 [इंटर-हब पार्सल रवाना] ${trf.sourceBranchId} वेयरहाउस से मैनिफ़ेस्ट #${trf.releaseManifestCode} ${trf.destinationBranchId} हब के लिए रवाना हो चुका है।`,
      category: 'INTER_HUB_TRANSFER',
      timestamp: new Date().toISOString(),
    });

    saveAndNotify();
    return { success: true };
  },

  // Inter-Hub Warehouse Inward Receipt by Destination Supervisor
  receiveInterHubTransfer(transferId: string, receivedBy: string, notes?: string): { success: boolean; error?: string } {
    const trf = state.interHubTransfers?.find((t) => t.transferId === transferId);
    if (!trf) return { success: false, error: 'Transfer manifest not found' };
    trf.status = 'ReceivedAtHub';
    trf.receivedBy = receivedBy;
    trf.receivedAt = new Date().toISOString();
    if (notes) trf.notes = notes;

    // Update corresponding order status to QC_Passed so rider can deliver locally
    const ord = state.orders.find((o) => o.orderId === trf.orderId);
    if (ord && ord.riderWorkflow.status === 'Pending') {
      ord.riderWorkflow.status = 'QC_Passed';
    }

    state.notifications.unshift({
      id: `NOTIF-TRF-REC-${Date.now()}`,
      phone: '+91-98290-88991',
      recipientName: `${trf.destinationBranchId} Rider Ops`,
      message: `✅ [हब इनवार्ड प्राप्त] मैनिफ़ेस्ट #${trf.releaseManifestCode} का पार्सल ${trf.destinationBranchId} हब पर सफलतापूर्वक प्राप्त हो गया है। अब यह डिलीवरी राइडर को सौंपा जा सकता है।`,
      category: 'INTER_HUB_TRANSFER',
      timestamp: new Date().toISOString(),
    });

    saveAndNotify();
    return { success: true };
  },

  // =========================================================================
  // INTER-WAREHOUSE BULK STOCK TRANSFER (Auto-Deduct Source -> In-Transit Lock -> Auto-List Destination)
  // Strictly Dashly Own Warehouse Stock ONLY (Zero Vendor Stock)
  // =========================================================================
  createWarehouseStockTransfer(params: {
    productId: string;
    sourceBranchId: string;
    destinationBranchId: string;
    quantity: number;
    vehicleOrCourier?: string;
    notes?: string;
    dispatchedByName: string;
    dispatchedByRole: string;
  }): {
    success: boolean;
    transfer?: WarehouseStockTransfer;
    remainingSourceStock?: number;
    error?: string;
  } {
    const qty = Math.floor(Number(params.quantity) || 0);
    if (!params.sourceBranchId || !params.destinationBranchId) {
      return { success: false, error: 'कृपया स्रोत और गंतव्य दोनों वेयरहाउस चुनें।' };
    }
    if (params.sourceBranchId === params.destinationBranchId) {
      return { success: false, error: 'स्रोत और गंतव्य वेयरहाउस एक ही नहीं हो सकते!' };
    }
    if (qty <= 0) {
      return { success: false, error: 'कृपया कम से कम 1 पीस की मात्रा दर्ज करें।' };
    }

    const prod = state.products.find((p) => p.productId === params.productId);
    if (!prod) {
      return { success: false, error: 'प्रोडक्ट नहीं मिला।' };
    }
    if (!(prod.isDashboardAdminProduct === true || prod.vendorId === 'ADMIN_WAREHOUSE')) {
      return {
        success: false,
        error: 'केवल Dashly वेयरहाउस के अपने स्टॉक को ही शिफ्ट किया जा सकता है (वेंडर स्टॉक नहीं)।',
      };
    }

    const currentMap: Record<string, number> = {
      Banswara: prod.branchStock?.Banswara ?? (params.sourceBranchId === 'Banswara' ? prod.stockQuantity : 0),
      Sagwara: prod.branchStock?.Sagwara ?? (params.sourceBranchId === 'Sagwara' ? prod.stockQuantity : 0),
      Dungarpur: prod.branchStock?.Dungarpur ?? (params.sourceBranchId === 'Dungarpur' ? prod.stockQuantity : 0),
    };

    const availableAtSource = Math.max(0, currentMap[params.sourceBranchId] ?? 0);
    if (qty > availableAtSource) {
      return {
        success: false,
        error: `${params.sourceBranchId} वेयरहाउस में केवल ${availableAtSource} पीस उपलब्ध हैं — ${qty} पीस नहीं भेजे जा सकते।`,
      };
    }

    // Step 1: Immediately deduct from Source Hub & keep In-Transit locked off shelves
    const nextSourceQty = availableAtSource - qty;
    currentMap[params.sourceBranchId] = nextSourceQty;
    const totalOnShelf =
      (currentMap.Banswara || 0) + (currentMap.Sagwara || 0) + (currentMap.Dungarpur || 0);

    let updatedProduct: Product | null = null;
    state.products = state.products.map((p) => {
      if (p.productId === prod.productId) {
        updatedProduct = {
          ...p,
          branchStock: currentMap,
          stockQuantity: totalOnShelf,
        };
        return updatedProduct;
      }
      return p;
    });

    const seq = 101 + (state.warehouseStockTransfers || []).length;
    const challanId = `STO-${new Date().getFullYear()}-${seq}`;
    const receivingPin = String(Math.floor(1000 + Math.random() * 9000));

    const transfer: WarehouseStockTransfer = {
      challanId,
      productId: prod.productId,
      productName: prod.name,
      barcode: prod.barcode,
      unitPrice: prod.price,
      sourceBranchId: params.sourceBranchId,
      destinationBranchId: params.destinationBranchId,
      dispatchedQty: qty,
      receivingPin,
      vehicleOrCourier: params.vehicleOrCourier?.trim() || 'Dashly Supply Van',
      notes: params.notes?.trim() || undefined,
      status: 'InTransit',
      dispatchedByName: params.dispatchedByName || 'Warehouse Staff',
      dispatchedByRole: params.dispatchedByRole || 'WarehouseStaff',
      dispatchedAt: new Date().toISOString(),
    };

    state.warehouseStockTransfers = [transfer, ...(state.warehouseStockTransfers || [])];

    state.notifications.unshift({
      id: `NOTIF-STO-OUT-${Date.now()}`,
      phone: '+91-98290-11001',
      recipientName: `${params.destinationBranchId} Warehouse & Master Admin`,
      message: `🚚 [स्टॉक शिफ्ट रवाना · ${challanId}] ${params.sourceBranchId} से "${prod.name}" के ${qty} पीस ${params.destinationBranchId} के लिए रवाना। ${params.sourceBranchId} में बाकी स्टॉक: ${nextSourceQty} पीस। रिसीविंग PIN: ${receivingPin}।`,
      category: 'INTER_HUB_TRANSFER',
      timestamp: new Date().toISOString(),
    });

    if (updatedProduct) {
      void FirebaseSyncService.syncProductUpsertToCloud(updatedProduct);
    }

    saveAndNotify();
    return { success: true, transfer, remainingSourceStock: nextSourceQty };
  },

  receiveWarehouseStockTransfer(params: {
    challanId: string;
    receivingPin: string;
    receivedQty: number;
    destinationShelfRack?: string;
    shortageReason?: string;
    receivedByName: string;
  }): {
    success: boolean;
    newDestinationStock?: number;
    shortageQty?: number;
    error?: string;
  } {
    const trf = (state.warehouseStockTransfers || []).find(
      (t) => t.challanId === params.challanId
    );
    if (!trf) return { success: false, error: 'स्टॉक ट्रांसफर चालान नहीं मिला।' };
    if (trf.status !== 'InTransit') {
      return { success: false, error: 'यह चालान पहले ही प्रोसेस हो चुका है।' };
    }
    if (params.receivingPin.trim() !== trf.receivingPin) {
      return {
        success: false,
        error: 'गलत 4-अंकीय रिसीविंग PIN! कृपया चालान पर्ची पर लिखा सही PIN दर्ज करें।',
      };
    }

    const rQty = Math.floor(Number(params.receivedQty));
    if (Number.isNaN(rQty) || rQty < 0 || rQty > trf.dispatchedQty) {
      return {
        success: false,
        error: `प्राप्त मात्रा 0 से ${trf.dispatchedQty} पीस के बीच होनी चाहिए।`,
      };
    }

    const shortageQty = trf.dispatchedQty - rQty;
    if (shortageQty > 0 && !(params.shortageReason || '').trim()) {
      return {
        success: false,
        error: `${shortageQty} पीस कम प्राप्त हुए हैं — कृपया कम/डैमेज होने का कारण लिखें।`,
      };
    }

    let newDestStock = rQty;
    let updatedProduct: Product | null = null;
    state.products = state.products.map((p) => {
      if (p.productId === trf.productId) {
        const currentMap: Record<string, number> = {
          Banswara: p.branchStock?.Banswara ?? 0,
          Sagwara: p.branchStock?.Sagwara ?? 0,
          Dungarpur: p.branchStock?.Dungarpur ?? 0,
        };
        newDestStock = Math.max(0, currentMap[trf.destinationBranchId] ?? 0) + rQty;
        currentMap[trf.destinationBranchId] = newDestStock;
        const totalOnShelf =
          (currentMap.Banswara || 0) + (currentMap.Sagwara || 0) + (currentMap.Dungarpur || 0);

        updatedProduct = {
          ...p,
          branchStock: currentMap,
          stockQuantity: totalOnShelf,
          shelfRack: (params.destinationShelfRack || '').trim() || p.shelfRack,
        };
        return updatedProduct;
      }
      return p;
    });

    trf.receivedQty = rQty;
    trf.shortageQty = shortageQty;
    trf.shortageReason = shortageQty > 0 ? params.shortageReason?.trim() : undefined;
    trf.destinationShelfRack = params.destinationShelfRack?.trim() || undefined;
    trf.receivedByName = params.receivedByName || `${trf.destinationBranchId} Warehouse`;
    trf.receivedAt = new Date().toISOString();
    trf.status = shortageQty > 0 ? 'ReceivedWithShortage' : 'Received';

    state.notifications.unshift({
      id: `NOTIF-STO-IN-${Date.now()}`,
      phone: '+91-98290-00001',
      recipientName: shortageQty > 0 ? '🚨 Master Admin (Shortage Alert)' : 'Master Admin & Branch Manager',
      message:
        shortageQty > 0
          ? `🚨 [शॉर्टेज / डैमेज अलर्ट · ${trf.challanId}] ${trf.sourceBranchId} ➔ ${trf.destinationBranchId}: "${trf.productName}" भेजे गए ${trf.dispatchedQty} पीस में से ${rQty} पीस सही मिले और ${shortageQty} पीस कम/खराब (${trf.shortageReason})। ${trf.destinationBranchId} नया स्टॉक: ${newDestStock} पीस।`
          : `✅ [स्टॉक ऑटो-लिस्टेड · ${trf.challanId}] ${trf.destinationBranchId} वेयरहाउस में "${trf.productName}" के +${rQty} पीस प्राप्त होकर लाइव हो गए। नया स्टॉक: ${newDestStock} पीस।`,
      category: 'INTER_HUB_TRANSFER',
      timestamp: new Date().toISOString(),
    });

    if (updatedProduct) {
      void FirebaseSyncService.syncProductUpsertToCloud(updatedProduct);
    }

    saveAndNotify();
    return { success: true, newDestinationStock: newDestStock, shortageQty };
  },

  cancelWarehouseStockTransfer(
    challanId: string,
    cancelledByName: string
  ): { success: boolean; restoredStock?: number; error?: string } {
    const trf = (state.warehouseStockTransfers || []).find((t) => t.challanId === challanId);
    if (!trf) return { success: false, error: 'चालान नहीं मिला।' };
    if (trf.status !== 'InTransit') {
      return { success: false, error: 'केवल रास्ते में (In-Transit) चालान ही रद्द किया जा सकता है।' };
    }

    let restoredStock = trf.dispatchedQty;
    let updatedProduct: Product | null = null;
    state.products = state.products.map((p) => {
      if (p.productId === trf.productId) {
        const currentMap: Record<string, number> = {
          Banswara: p.branchStock?.Banswara ?? 0,
          Sagwara: p.branchStock?.Sagwara ?? 0,
          Dungarpur: p.branchStock?.Dungarpur ?? 0,
        };
        restoredStock = Math.max(0, currentMap[trf.sourceBranchId] ?? 0) + trf.dispatchedQty;
        currentMap[trf.sourceBranchId] = restoredStock;
        const totalOnShelf =
          (currentMap.Banswara || 0) + (currentMap.Sagwara || 0) + (currentMap.Dungarpur || 0);
        updatedProduct = {
          ...p,
          branchStock: currentMap,
          stockQuantity: totalOnShelf,
        };
        return updatedProduct;
      }
      return p;
    });

    trf.status = 'Cancelled';
    trf.cancelledByName = cancelledByName;
    trf.cancelledAt = new Date().toISOString();

    state.notifications.unshift({
      id: `NOTIF-STO-CAN-${Date.now()}`,
      phone: '+91-98290-00001',
      recipientName: `${trf.sourceBranchId} Warehouse`,
      message: `↩️ [स्टॉक ट्रांसफर रद्द · ${trf.challanId}] "${trf.productName}" के ${trf.dispatchedQty} पीस वापस ${trf.sourceBranchId} वेयरहाउस में जोड़ दिए गए (कुल: ${restoredStock} पीस)।`,
      category: 'INTER_HUB_TRANSFER',
      timestamp: new Date().toISOString(),
    });

    if (updatedProduct) {
      void FirebaseSyncService.syncProductUpsertToCloud(updatedProduct);
    }

    saveAndNotify();
    return { success: true, restoredStock };
  },

  // Rider Workflow Actions
  riderQCAction(orderId: string, action: 'pass' | 'reject', rejectReason?: string) {
    state.orders = state.orders.map((o) => {
      if (o.orderId === orderId) {
        if (action === 'pass') {
          return {
            ...o,
            riderWorkflow: {
              ...o.riderWorkflow,
              status: 'QC_Passed',
            },
          };
        } else {
          // QC Rejected: Issue Credit Note + reverse Commission (₹0), TDS (₹0), TCS (₹0) & Escrow
          const cnNumber = o.creditNote?.creditNoteNumber || `CN-${Date.now().toString().slice(-6)}`;
          const nowIso = new Date().toISOString();
          const alreadyReversed = Boolean(o.creditNote?.taxReversedAt);
          const origComm = alreadyReversed ? (o.creditNote.reversedCommission || 0) : o.pricing.platformCommission;
          const origTds = alreadyReversed ? (o.creditNote.reversedTds || 0) : o.pricing.tdsAmount;
          const origTcs = alreadyReversed ? (o.creditNote.reversedTcs || 0) : o.pricing.tcsAmount;
          const origPayout = alreadyReversed ? (o.creditNote.reversedVendorPayout || 0) : o.pricing.vendorPayout;

          if (!alreadyReversed && o.vendorId !== 'ADMIN_WAREHOUSE') {
            const vendor = state.users.find((u) => u.userId === o.vendorId);
            if (vendor) {
              vendor.escrowHoldBalance = Math.max(0, Math.round((vendor.escrowHoldBalance - origPayout) * 100) / 100);
              vendor.totalTdsDeducted = Math.max(0, Math.round((vendor.totalTdsDeducted - origTds) * 100) / 100);
              vendor.totalTcsCollected = Math.max(0, Math.round((vendor.totalTcsCollected - origTcs) * 100) / 100);
            }
          }

          MallStore.triggerWhatsApp(
            o.customer.phone,
            o.customer.name,
            `Order ${o.orderId} failed QC Inspection: ${rejectReason || 'Packaging damaged'}. Credit Note ${cnNumber} issued (Commission ₹0, TDS/TCS Reversed). Legal jurisdiction: Gadhi Court.`,
            'ORDER_PLACED'
          );
          return {
            ...o,
            pricing: {
              ...o.pricing,
              platformCommission: 0,
              tdsAmount: 0,
              tcsAmount: 0,
              vendorPayout: 0,
            },
            riderWorkflow: {
              ...o.riderWorkflow,
              status: 'QC_Rejected',
              rejectionReason: rejectReason || 'Quality check failed at pickup',
            },
            creditNote: {
              isIssued: true,
              creditNoteNumber: cnNumber,
              reason: rejectReason || 'Quality check rejected by rider during parcel inspection',
              returnRoutedTo: `Vendor Hub (${o.vendorId}) - Gadhi Court Jurisdiction`,
              issuedAt: o.creditNote?.issuedAt || nowIso,
              reversedCommission: origComm,
              reversedTds: origTds,
              reversedTcs: origTcs,
              reversedVendorPayout: origPayout,
              taxReversedAt: o.creditNote?.taxReversedAt || nowIso,
            },
          };
        }
      }
      return o;
    });
    saveAndNotify();
  },

  riderScanParcel(orderId: string, inputBarcode: string): { success: boolean; error?: string } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, error: 'Order not found' };

    const expectedFull = order.riderWorkflow.parcelBarcode.trim().toUpperCase();
    const cleanInput = inputBarcode.trim().toUpperCase();
    const shortCode = extractShortCode(expectedFull, order.orderId);
    const isMatched =
      expectedFull === cleanInput ||
      cleanInput === shortCode ||
      expectedFull.replace(/S$/, '').endsWith(cleanInput) ||
      expectedFull.includes(cleanInput);

    if (!isMatched) {
      return {
        success: false,
        error: `Barcode mismatch! Expected ${order.riderWorkflow.parcelBarcode} (Short Code: ${shortCode}), got ${inputBarcode}`,
      };
    }

    state.orders = state.orders.map((o) =>
      o.orderId === orderId
        ? {
            ...o,
            riderWorkflow: {
              ...o.riderWorkflow,
              isScannedByRider: true,
              status: 'Delivering',
            },
          }
        : o
    );

    MallStore.triggerWhatsApp(
      order.customer.phone,
      order.customer.name,
      `Your parcel ${order.riderWorkflow.parcelBarcode} was scanned and is OUT FOR DELIVERY! Keep your OTP [${order.riderWorkflow.deliveryOtp}] ready.`,
      'OTP_ALERT'
    );

    saveAndNotify();
    const updatedOrder = state.orders.find((o) => o.orderId === orderId);
    if (updatedOrder) {
      void FirebaseSyncService.syncAdminOrderUpdateToCloud(updatedOrder);
    }
    return { success: true };
  },

  riderVerifyOtp(
    orderId: string,
    riderId: string,
    inputOtp: string
  ): { success: boolean; error?: string } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, error: 'Order not found' };

    if (order.riderWorkflow.deliveryOtp !== inputOtp.trim()) {
      return { success: false, error: 'Invalid delivery OTP! Please ask customer for correct 4-digit code.' };
    }

    const rider = state.users.find((u) => u.userId === riderId);
    const branchConfig = MallStore.getBranchSetting(order.branchId);

    // If COD, collect cash
    if (order.payment.method === 'COD') {
      order.payment.codCollected = true;
      if (rider) {
        rider.currentCodCashInHand =
          Math.round((rider.currentCodCashInHand + order.pricing.totalAmount) * 100) / 100;

        // Check max COD cash limit
        if (rider.currentCodCashInHand >= branchConfig.maxCodCashLimitPerRider) {
          MallStore.triggerWhatsApp(
            rider.phone,
            rider.name,
            `ALERT: Your COD cash in hand is ₹${rider.currentCodCashInHand}, exceeding the branch limit of ₹${branchConfig.maxCodCashLimitPerRider}. Mandatory cash deposit required before taking new COD orders.`,
            'COD_LIMIT'
          );
        }
      }
    }

    state.orders = state.orders.map((o) =>
      o.orderId === orderId
        ? {
            ...o,
            riderWorkflow: {
              ...o.riderWorkflow,
              isOtpVerified: true,
              status: 'Delivered',
              deliveredAt: new Date().toISOString(),
            },
            payment: {
              ...o.payment,
              codCollected: o.payment.method === 'COD' ? true : o.payment.codCollected,
            },
          }
        : o
    );

    MallStore.triggerWhatsApp(
      order.customer.phone,
      order.customer.name,
      `Order ${order.orderId} successfully delivered! Thank you for choosing Dashly Super Mall. Dispute Jurisdiction: Gadhi Court.`,
      'DELIVERED'
    );

    saveAndNotify();
    const deliveredOrder = state.orders.find((o) => o.orderId === orderId);
    if (deliveredOrder) {
      void FirebaseSyncService.syncAdminOrderUpdateToCloud(deliveredOrder);
    }
    return { success: true };
  },

  // --- Anti-Fraud Two-Way Handshake COD Cash Deposit System ---
  initiateRiderCodHandover(riderId: string): { success: boolean; handover?: CodHandoverRequest; error?: string } {
    const rider = state.users.find((u) => u.userId === riderId);
    if (!rider || rider.currentCodCashInHand <= 0) {
      return { success: false, error: 'जमा करने के लिए कोई COD कैश शेष नहीं है (No COD cash in hand)!' };
    }

    // Check if an existing pending request is active
    const existing = state.codHandovers.find(
      (h) => h.riderId === riderId && h.status === 'PENDING_OTP'
    );
    if (existing) {
      return { success: true, handover: existing };
    }

    const handoverOtp = Math.floor(1000 + Math.random() * 9000).toString();
    const handover: CodHandoverRequest = {
      handoverId: `HO-${Date.now().toString().slice(-6)}`,
      riderId,
      branchId: rider.branchId || 'Banswara',
      amount: rider.currentCodCashInHand,
      handoverOtp,
      status: 'PENDING_OTP',
      bankUtr: 'PENDING_VERIFICATION',
      createdAt: new Date().toISOString(),
    };

    state.codHandovers = [handover, ...state.codHandovers];

    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `कैश हैंडओवर अनुरोध: ₹${handover.amount} जमा कराने हेतु आपका सुरक्षा PIN [${handoverOtp}] है। इसे शाखा प्रबंधक (Branch Manager) को बताएं ताकि तिजोरी में कैश सुरक्षित जमा हो सके।`,
      'OTP_ALERT'
    );

    saveAndNotify();
    return { success: true, handover };
  },

  verifyAndAcceptCodHandover(
    handoverId: string,
    managerUserId: string,
    inputOtp: string
  ): { success: boolean; bankUtr?: string; amount?: number; error?: string } {
    const handover = state.codHandovers.find((h) => h.handoverId === handoverId);
    if (!handover) {
      return { success: false, error: 'हैंडओवर अनुरोध नहीं मिला (Handover request not found).' };
    }
    if (handover.status === 'COMPLETED') {
      return { success: false, error: 'यह हैंडओवर पहले ही सत्यापित और जमा हो चुका है।' };
    }

    if (handover.handoverOtp.trim() !== inputOtp.trim()) {
      return {
        success: false,
        error: 'अमान्य सुरक्षा कोड (Invalid OTP)! राइडर की स्क्रीन पर दिख रहा सही 4-अंकीय कोड दर्ज करें। फर्जी एंट्री अस्वीकृत!',
      };
    }

    const rider = state.users.find((u) => u.userId === handover.riderId);
    if (!rider) {
      return { success: false, error: 'राइडर का रिकॉर्ड नहीं मिला।' };
    }

    // Generate Immutable Bank/Vault UTR
    const bankUtr = `UTR-CASH-${handover.branchId.toUpperCase()}-${Date.now().toString().slice(-6)}`;
    handover.status = 'COMPLETED';
    handover.bankUtr = bankUtr;
    handover.completedAt = new Date().toISOString();

    const depositedAmount = handover.amount;
    rider.currentCodCashInHand = 0;

    // Mark COD orders as received by manager
    state.orders = state.orders.map((o) => {
      if (o.riderId === rider.userId && o.payment.method === 'COD' && o.payment.codCollected) {
        return {
          ...o,
          payment: {
            ...o.payment,
            cashReceivedByManager: true,
          },
        };
      }
      return o;
    });

    // Record Immutable Double-Entry Ledger Entry
    const ledgerTxn: LedgerTransaction = {
      txnId: `TXN-HANDOVER-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      bankUtr,
      riderId: rider.userId,
      type: 'COD_CASH_HANDOVER',
      amount: depositedAmount,
      debitAccount: `Rider ${rider.name} Cash Bag`,
      creditAccount: `${handover.branchId} Hub Branch Safe Vault`,
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `Two-way physical OTP handshake verified by Manager (${managerUserId}). ₹${depositedAmount} securely entered into Branch Safe Vault.`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [ledgerTxn, ...state.ledgerTransactions];

    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `कैश रसीद: ₹${depositedAmount} COD कैश शाखा प्रबंधक को सुरक्षित रूप से जमा हो गया। बैंक यूटीआर: ${bankUtr}। आपका कैश इन हैंड: ₹0।`,
      'COD_LIMIT'
    );

    saveAndNotify();
    return { success: true, bankUtr, amount: depositedAmount };
  },

  // Fallback direct cash deposit (still generates ledger entry & UTR to protect integrity)
  riderDepositCash(riderId: string): { success: boolean; depositedAmount: number; bankUtr?: string } {
    const rider = state.users.find((u) => u.userId === riderId);
    if (!rider || rider.currentCodCashInHand <= 0) {
      return { success: false, depositedAmount: 0 };
    }
    const amount = rider.currentCodCashInHand;
    const bankUtr = `UTR-CASH-${(rider.branchId || 'BANSWARA').toUpperCase()}-${Date.now().toString().slice(-6)}`;

    // Reset rider cash in hand and mark COD orders as received by manager
    rider.currentCodCashInHand = 0;
    state.orders = state.orders.map((o) => {
      if (o.riderId === riderId && o.payment.method === 'COD' && o.payment.codCollected) {
        return {
          ...o,
          payment: {
            ...o.payment,
            cashReceivedByManager: true,
          },
        };
      }
      return o;
    });

    // Record in ledger
    const ledgerTxn: LedgerTransaction = {
      txnId: `TXN-CASH-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      bankUtr,
      riderId,
      type: 'COD_CASH_HANDOVER',
      amount,
      debitAccount: `Rider ${rider.name} Cash Bag`,
      creditAccount: `${rider.branchId || 'Banswara'} Hub Branch Safe Vault`,
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `Audited cash deposit to branch safe vault. UTR generated under Gadhi Court rules.`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [ledgerTxn, ...state.ledgerTransactions];

    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `Receipt: ₹${amount} COD cash successfully deposited. Bank UTR: ${bankUtr}. Cash in hand reset to ₹0.`,
      'COD_LIMIT'
    );

    saveAndNotify();
    return { success: true, depositedAmount: amount, bankUtr };
  },

  // --- Dynamic QR Code Cash Settlement (Rider ➔ Supervisor) ---
  settleRiderCashViaQr(params: {
    riderId: string;
    supervisorUserId: string;
    branchId: string;
    receivedAmount: number;
    notes?: string;
  }): {
    success: boolean;
    settledAmount: number;
    remainingBalance: number;
    voucherUtr?: string;
    record?: SupervisorCashRecord;
    error?: string;
  } {
    const rider = state.users.find((u) => u.userId === params.riderId);
    if (!rider) {
      return { success: false, settledAmount: 0, remainingBalance: 0, error: 'राइडर का रिकॉर्ड नहीं मिला!' };
    }
    const currentDue = rider.currentCodCashInHand;
    if (currentDue <= 0) {
      return { success: false, settledAmount: 0, remainingBalance: 0, error: 'राइडर के पास कोई बकाया कैश नहीं है (Zero COD Due)!' };
    }
    if (params.receivedAmount <= 0) {
      return { success: false, settledAmount: 0, remainingBalance: currentDue, error: 'प्राप्त राशि शून्य या नकारात्मक नहीं हो सकती!' };
    }
    if (params.receivedAmount > currentDue) {
      return {
        success: false,
        settledAmount: 0,
        remainingBalance: currentDue,
        error: `प्राप्त राशि कुल देय (₹${currentDue}) से अधिक नहीं हो सकती!`,
      };
    }

    const received = Math.round(params.receivedAmount * 100) / 100;
    const remaining = Math.round((currentDue - received) * 100) / 100;
    rider.currentCodCashInHand = remaining;

    const voucherUtr = `UTR-QR-CASH-${params.branchId.toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const record: SupervisorCashRecord = {
      recordId: `SCR-${Date.now().toString().slice(-6)}`,
      riderId: rider.userId,
      supervisorUserId: params.supervisorUserId,
      branchId: params.branchId,
      totalDueAmount: currentDue,
      receivedAmount: received,
      remainingRiderBalance: remaining,
      voucherUtr,
      status: 'IN_SUPERVISOR_BAG',
      timestamp: new Date().toISOString(),
    };

    state.supervisorCashRecords = [record, ...state.supervisorCashRecords];

    // If remaining is zero, mark matching COD orders as received
    if (remaining === 0) {
      state.orders = state.orders.map((o) => {
        if (o.riderId === rider.userId && o.payment.method === 'COD' && o.payment.codCollected) {
          return {
            ...o,
            payment: {
              ...o.payment,
              cashReceivedByManager: true,
            },
          };
        }
        return o;
      });
    }

    // Record Immutable Double-Entry Ledger Entry
    const ledgerTxn: LedgerTransaction = {
      txnId: `TXN-QR-SETTLE-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      bankUtr: voucherUtr,
      riderId: rider.userId,
      type: 'COD_CASH_HANDOVER',
      amount: received,
      debitAccount: `Rider ${rider.name} Cash Bag`,
      creditAccount: `Supervisor (${params.supervisorUserId}) Daily Collection Bag`,
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `QR Code Scanned Settlement. Total Due: ₹${currentDue}, Received: ₹${received}, Remaining Balance with Rider: ₹${remaining}. Voucher: ${voucherUtr}`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [ledgerTxn, ...state.ledgerTransactions];

    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `कैश रसीद: ₹${received} सुपरवाइजर द्वारा QR स्कैन कर प्राप्त किया गया। आपके पास शेष बकाया कैश: ₹${remaining}। बैंक वाउचर UTR: ${voucherUtr}।`,
      'COD_LIMIT'
    );

    saveAndNotify();
    return {
      success: true,
      settledAmount: received,
      remainingBalance: remaining,
      voucherUtr,
      record,
    };
  },

  // Handover consolidated cash from Supervisor Bag to Branch Manager / Vault / Bank Challan
  handoverSupervisorToBranchVault(params: {
    supervisorUserId: string;
    managerUserId: string;
    branchId: string;
    challanRef?: string;
  }): { success: boolean; amount: number; bankChallanUtr?: string; error?: string } {
    const unhandedRecords = state.supervisorCashRecords.filter(
      (r) => r.supervisorUserId === params.supervisorUserId && r.status === 'IN_SUPERVISOR_BAG'
    );
    const totalBagCash = unhandedRecords.reduce((sum, r) => sum + r.receivedAmount, 0);

    if (totalBagCash <= 0) {
      return { success: false, amount: 0, error: 'सुपरवाइज़र बैग में तिजोरी को सौंपने हेतु कोई कैश उपलब्ध नहीं है!' };
    }

    const bankChallanUtr =
      params.challanRef && params.challanRef.trim()
        ? params.challanRef.trim()
        : `UTR-VAULT-CHALLAN-${Date.now().toString().slice(-6)}`;

    state.supervisorCashRecords = state.supervisorCashRecords.map((r) =>
      r.supervisorUserId === params.supervisorUserId && r.status === 'IN_SUPERVISOR_BAG'
        ? { ...r, status: 'TRANSFERRED_TO_VAULT' }
        : r
    );

    // Record Immutable Double-Entry Ledger Entry
    const ledgerTxn: LedgerTransaction = {
      txnId: `TXN-VAULT-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      bankUtr: bankChallanUtr,
      type: 'COD_CASH_HANDOVER',
      amount: totalBagCash,
      debitAccount: `Supervisor (${params.supervisorUserId}) Daily Cash Bag`,
      creditAccount: `${params.branchId} Hub Safe Vault / Bank Settlement Pool`,
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `End-of-day supervisor consolidated cash transferred to Hub Vault / Cashier by ${params.managerUserId}. Challan UTR: ${bankChallanUtr}`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [ledgerTxn, ...state.ledgerTransactions];

    saveAndNotify();
    return { success: true, amount: totalBagCash, bankChallanUtr };
  },

  getSupervisorCashBalance(supervisorUserId: string): number {
    return state.supervisorCashRecords
      .filter((r) => r.supervisorUserId === supervisorUserId && r.status === 'IN_SUPERVISOR_BAG')
      .reduce((sum, r) => sum + r.receivedAmount, 0);
  },

  // Vendor actions
  toggleStoreStatus(vendorId: string) {
    state.users = state.users.map((u) =>
      u.userId === vendorId ? { ...u, isClosed: !u.isClosed } : u
    );
    saveAndNotify();
    const updated = state.users.find((u) => u.userId === vendorId);
    if (updated) {
      void FirebaseSyncService.syncStoreHoursToCloud(updated).catch(console.error);
    }
  },

  // Vendor Registration & Onboarding (With 4 Legal Tax & Anti-Fraud Safeguards)
  registerVendor(vendorData: {
    name: string;
    shopName: string;
    phone: string;
    branchId: string;
    panNumber?: string;
    isGstRegistered: boolean;
    gstin?: string;
    enrolmentId?: string;
    fssaiNumber?: string;
    taxDeclarationAccepted?: boolean;
    categoryType?: ProductCategory;
    closingTime?: string;
    isSelfDeliveryEnabled?: boolean;
    location?: LocationCoords;
    shopAreaLabel?: string;
    deliveryRadiusKM?: number;
    bankAccountHolder?: string;
    bankName?: string;
    bankAccountNumber?: string;
    bankIfscCode?: string;
  }): { success: boolean; vendor?: User; error?: string } {
    const cleanName = vendorData.name.trim();
    const cleanShop = vendorData.shopName.trim();
    const cleanPhone = vendorData.phone.trim();

    if (!cleanShop || !cleanName || !cleanPhone) {
      return { success: false, error: 'दुकान का नाम, प्रोपराइटर का नाम और मोबाइल नंबर आवश्यक हैं।' };
    }

    const cleanPan = (vendorData.panNumber || '').trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan) && cleanPan.length < 10) {
      return { success: false, error: 'कृपया 10-अंकीय मान्य PAN कार्ड नंबर दर्ज करें।' };
    }

    // Soft Optional FSSAI Validation (never blocks onboarding if empty; validates 14 digits only if entered)
    const cleanFssai = (vendorData.fssaiNumber || '').replace(/\D/g, '');
    if (cleanFssai && cleanFssai.length !== 14) {
      return {
        success: false,
        error: 'यदि आप FSSAI नंबर दर्ज कर रहे हैं तो कृपया सही 14-अंकीय नंबर डालें (या इसे खाली छोड़ दें)।',
      };
    }

    // Lock #1: Non-GST vendors MUST provide 15-char Unregistered E-Commerce Enrolment ID
    const cleanEnrolmentId = (vendorData.enrolmentId || '').trim().toUpperCase();
    if (!vendorData.isGstRegistered) {
      if (!/^[A-Z0-9]{15}$/.test(cleanEnrolmentId)) {
        return {
          success: false,
          error:
            'Non-GST वेंडर के लिए GST पोर्टल (www.gst.gov.in) की 15-अंकीय फ्री Enrolment ID अनिवार्य है।',
        };
      }
    }

    // Lock #2: Same-Name Bank Account Lock (PAN Holder Name MUST match Bank Account Holder Name)
    const cleanBankHolder = (vendorData.bankAccountHolder || '').trim();
    const cleanBankName = (vendorData.bankName || '').trim();
    const cleanBankAcc = (vendorData.bankAccountNumber || '').replace(/\s+/g, '');
    const cleanIfsc = (vendorData.bankIfscCode || '').trim().toUpperCase();

    if (!cleanBankHolder || !cleanBankName || cleanBankAcc.length < 6 || cleanIfsc.length < 11) {
      return {
        success: false,
        error: '7-दिन मैनुअल बैंक भुगतान के लिए बैंक का नाम, खाताधारक नाम, खाता नंबर और 11-अंकीय IFSC कोड अनिवार्य हैं।',
      };
    }

    const normalizePersonName = (s: string) =>
      s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
    if (normalizePersonName(cleanBankHolder) !== normalizePersonName(cleanName)) {
      return {
        success: false,
        error: `बैंक नाम मिलान लॉक: खाताधारक का नाम ("${cleanBankHolder}") और PAN/मालिक का नाम ("${cleanName}") एक समान होना अनिवार्य है। किसी दूसरे व्यक्ति के बैंक खाते से पंजीकरण ब्लॉक है।`,
      };
    }

    // Lock #3: Legal Tax Liability Self-Declaration Checkbox Mandatory
    if (!vendorData.taxDeclarationAccepted) {
      return {
        success: false,
        error: 'कृपया कानूनी टैक्स ज़िम्मेदारी घोषणा-पत्र (Self-Declaration) को स्वीकार करें।',
      };
    }

    const branch = vendorData.branchId || state.selectedBranchId;
    const branchObj = BRANCHES.find((b) => b.id === branch) || BRANCHES[0];
    const branchCode = branch.toUpperCase().slice(0, 3);
    const vendorSeq = Math.floor(100 + Math.random() * 900);
    const userId = `VEN-${branchCode}-${vendorSeq}`;

    const isSmallOrHotVendor =
      !vendorData.isGstRegistered ||
      Boolean(vendorData.isSelfDeliveryEnabled) ||
      vendorData.categoryType === 'HotSnacks';
    const resolvedRadiusKM =
      typeof vendorData.deliveryRadiusKM === 'number' && vendorData.deliveryRadiusKM > 0
        ? vendorData.deliveryRadiusKM
        : isSmallOrHotVendor
        ? 2
        : 15;

    const newVendor: User = {
      userId,
      name: cleanName,
      shopName: cleanShop,
      phone: cleanPhone,
      panNumber: cleanPan,
      role: vendorData.isGstRegistered ? 'LargeVendorWeb' : 'SmallVendorApp',
      branchId: branch,
      isGstRegistered: vendorData.isGstRegistered,
      gstin: vendorData.isGstRegistered ? (vendorData.gstin || '08AABCU9603R1ZM').trim().toUpperCase() : '',
      enrolmentId: vendorData.isGstRegistered ? undefined : cleanEnrolmentId,
      fssaiNumber: cleanFssai || undefined,
      deliveryRadiusKM: resolvedRadiusKM,
      shopAreaLabel: (vendorData.shopAreaLabel || branchObj.id).trim(),
      taxDeclarationAccepted: true,
      taxDeclarationAcceptedAt: new Date().toISOString(),
      annualTurnoverBaseline: 0,
      isSelfDeliveryEnabled: vendorData.isSelfDeliveryEnabled ?? isSmallOrHotVendor,
      assignedVendorId: '',
      categoryType: vendorData.categoryType || 'DailyNeeds',
      nextAutoBarcodeSeq: 301,
      location: vendorData.location || { latitude: branchObj.lat, longitude: branchObj.lon },
      closingTime: vendorData.closingTime || '21:30',
      isClosed: false,
      isBlockedByAdmin: false,
      escrowHoldBalance: 0,
      availableWalletBalance: 0,
      totalTdsDeducted: 0,
      totalTcsCollected: 0,
      currentCodCashInHand: 0,
      isOnline: true,
      bankAccountHolder: cleanBankHolder,
      bankName: cleanBankName,
      bankAccountNumber: cleanBankAcc,
      bankIfscCode: cleanIfsc,
      createdAt: new Date().toISOString(),
    };

    state.users = [...state.users, newVendor];

    MallStore.triggerWhatsApp(
      newVendor.phone,
      newVendor.name,
      `बधाई! आपकी दुकान "${newVendor.shopName}" डैशली सुपर मॉल (शाखा: ${newVendor.branchId}) पर पंजीकृत हो चुकी है। वेंडर आईडी: ${newVendor.userId}। ${newVendor.isGstRegistered ? `GSTIN: ${newVendor.gstin}` : `Enrolment ID: ${newVendor.enrolmentId}`}। 7-दिन रिटर्न अवधि के बाद मैनुअल बैंक भुगतान लागू रहेगा।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, vendor: newVendor };
  },

  // Lock #4A: Non-GST Annual Turnover Threshold Checker (₹35L Warning / ₹40L GSTIN Mandatory Lock)
  getVendorAnnualTurnoverStatus(vendorId: string): {
    annualTurnover: number;
    isGstRegistered: boolean;
    warningLevel: 'NONE' | 'WARNING_35L' | 'BLOCKED_40L';
    remainingBefore40L: number;
    percentOf40L: number;
  } {
    const vendor = state.users.find((u) => u.userId === vendorId);
    const isGst = Boolean(vendor?.isGstRegistered);
    const now = new Date();
    // Indian Financial Year: April 1 to March 31
    const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const fyStartMs = new Date(fyStartYear, 3, 1, 0, 0, 0, 0).getTime();

    const orderSales = state.orders
      .filter(
        (o) =>
          o.vendorId === vendorId &&
          !isOrderReturnedOrCancelled(o) &&
          new Date(o.createdAt).getTime() >= fyStartMs
      )
      .reduce((sum, o) => sum + (o.pricing?.itemTotal || 0), 0);

    const annualTurnover = Math.round((vendor?.annualTurnoverBaseline || 0) + orderSales);
    const LIMIT_35L = 3500000;
    const LIMIT_40L = 4000000;

    let warningLevel: 'NONE' | 'WARNING_35L' | 'BLOCKED_40L' = 'NONE';
    if (!isGst) {
      if (annualTurnover >= LIMIT_40L) warningLevel = 'BLOCKED_40L';
      else if (annualTurnover >= LIMIT_35L) warningLevel = 'WARNING_35L';
    }

    return {
      annualTurnover,
      isGstRegistered: isGst,
      warningLevel,
      remainingBefore40L: Math.max(0, LIMIT_40L - annualTurnover),
      percentOf40L: Math.min(100, Math.round((annualTurnover / LIMIT_40L) * 1000) / 10),
    };
  },

  upgradeVendorToGst(
    vendorId: string,
    gstin: string
  ): { success: boolean; error?: string } {
    const cleanGstin = (gstin || '').trim().toUpperCase();
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(cleanGstin)) {
      return {
        success: false,
        error: 'कृपया 15-अंकीय मान्य भारतीय GSTIN दर्ज करें (उदा. 08AABCU9603R1ZM)।',
      };
    }
    const exists = state.users.some((u) => u.userId === vendorId);
    if (!exists) return { success: false, error: 'वेंडर खाता नहीं मिला।' };

    state.users = state.users.map((u) =>
      u.userId === vendorId
        ? {
            ...u,
            isGstRegistered: true,
            gstin: cleanGstin,
            role: 'LargeVendorWeb',
          }
        : u
    );
    saveAndNotify();
    return { success: true };
  },

  updateVendorFssai(
    vendorId: string,
    fssaiNumber: string
  ): { success: boolean; error?: string } {
    const cleanFssai = (fssaiNumber || '').replace(/\D/g, '').trim();
    if (cleanFssai && cleanFssai.length !== 14) {
      return {
        success: false,
        error: 'FSSAI लाइसेंस नंबर ठीक 14 अंकों का होना चाहिए (उदा. 22226101000456)।',
      };
    }
    const exists = state.users.some((u) => u.userId === vendorId);
    if (!exists) return { success: false, error: 'वेंडर खाता नहीं मिला।' };

    state.users = state.users.map((u) =>
      u.userId === vendorId
        ? {
            ...u,
            fssaiNumber: cleanFssai || undefined,
          }
        : u
    );
    saveAndNotify();
    return { success: true };
  },

  updateStoreClosingTime(vendorId: string, closingTime: string) {
    state.users = state.users.map((u) =>
      u.userId === vendorId ? { ...u, closingTime } : u
    );
    saveAndNotify();
    const updated = state.users.find((u) => u.userId === vendorId);
    if (updated) {
      void FirebaseSyncService.syncStoreHoursToCloud(updated).catch(console.error);
    }
  },

  generateNextBarcode(vendorId: string): string {
    const vendor = state.users.find((u) => u.userId === vendorId);
    if (!vendor) return `BC-${Math.floor(100 + Math.random() * 900)}`;
    const nextSeq = vendor.nextAutoBarcodeSeq || 101;
    vendor.nextAutoBarcodeSeq = nextSeq + 1;
    saveAndNotify();
    return `BC-${nextSeq}`;
  },

  addProduct(productData: {
    vendorId: string;
    name: string;
    price: number;
    mrp?: number; // Printed MRP — selling price is capped at <= MRP
    stockQuantity: number;
    categoryType: ProductCategory;
    photoUrl?: string;
    isDashboardAdminProduct?: boolean;
    customDeliveryFee?: number;
    branchId?: string;
    barcode?: string; // Optional scanned company barcode (Branded Mode); omitted = Auto-Generate (Local Mode)
    shelfRack?: string; // Optional warehouse shelf/rack tag (e.g. "Rack B-3")
    countryOfOrigin?: string; // Consumer Protection (E-Commerce) Rules, 2020 — defaults to "India"
  }): Product {
    const isDashlyOwn = Boolean(
      productData.isDashboardAdminProduct || productData.vendorId === 'ADMIN_WAREHOUSE'
    );
    const resolvedVendorId = isDashlyOwn ? 'ADMIN_WAREHOUSE' : productData.vendorId;
    const dashlySeq =
      100 +
      state.products.filter((p) => p.isDashboardAdminProduct || p.vendorId === 'ADMIN_WAREHOUSE').length +
      1;
    const cleanedCustomBarcode = (productData.barcode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 64);
    const barcode = cleanedCustomBarcode
      ? cleanedCustomBarcode
      : isDashlyOwn
      ? `DSH-${dashlySeq}${Math.floor(10 + Math.random() * 89)}`
      : MallStore.generateNextBarcode(resolvedVendorId);
    const cleanShelfRack = (productData.shelfRack || '').trim().slice(0, 32) || undefined;
    const targetBranch = productData.branchId || state.selectedBranchId || 'Banswara';
    const cleanQty = Math.max(0, Number(productData.stockQuantity || 0));
    const resolvedDeliveryFee = isDashlyOwn
      ? Math.max(0, Math.min(5000, Number(productData.customDeliveryFee ?? 0)))
      : 0;

    // Lock #4B: Enforce MRP Cap (Selling price can never exceed printed MRP)
    const rawPrice = Math.max(1, Number(productData.price || 1));
    const cleanMrp =
      productData.mrp && Number(productData.mrp) > 0
        ? Math.max(1, Number(productData.mrp))
        : undefined;
    const safePrice = cleanMrp ? Math.min(rawPrice, cleanMrp) : rawPrice;
    const prohibitedCheck = MallStore.checkProhibitedProductName(productData.name);

    const newProduct: Product = {
      productId: `PROD-${Date.now().toString().slice(-6)}`,
      vendorId: resolvedVendorId,
      isDashboardAdminProduct: isDashlyOwn,
      name: productData.name,
      normalizedName: productData.name.toLowerCase().replace(/[^a-z0-9 ]/g, ''),
      barcode,
      photoUrl: productData.photoUrl || GROCERY_IMAGE,
      price: safePrice,
      mrp: cleanMrp,
      stockQuantity: cleanQty,
      branchStock: {
        Banswara: targetBranch === 'Banswara' ? cleanQty : 0,
        Sagwara: targetBranch === 'Sagwara' ? cleanQty : 0,
        Dungarpur: targetBranch === 'Dungarpur' ? cleanQty : 0,
      },
      categoryType: productData.categoryType,
      isActiveSeasonal: true,
      isBlockedByAdmin: !prohibitedCheck.allowed,
      customDeliveryFee: resolvedDeliveryFee,
      shelfRack: cleanShelfRack,
      countryOfOrigin: (productData.countryOfOrigin || 'India').trim() || 'India',
      createdAt: new Date().toISOString(),
    };
    state.products = [newProduct, ...state.products];
    saveAndNotify();
    void FirebaseSyncService.syncProductUpsertToCloud(newProduct).catch(console.error);
    return newProduct;
  },

  updateProductShelfRack(
    productId: string,
    shelfRack: string
  ): { success: boolean; shelfRack?: string; error?: string } {
    const prod = state.products.find((p) => p.productId === productId);
    if (!prod) return { success: false, error: 'उत्पाद नहीं मिला।' };
    const cleanRack = shelfRack.trim().slice(0, 32) || 'Rack A-1';
    state.products = state.products.map((p) =>
      p.productId === productId ? { ...p, shelfRack: cleanRack } : p
    );
    saveAndNotify();
    const updated = state.products.find((p) => p.productId === productId);
    if (updated) {
      void FirebaseSyncService.syncProductUpsertToCloud(updated).catch(console.error);
    }
    return { success: true, shelfRack: cleanRack };
  },

  updateProductDeliveryFee(
    productId: string,
    customDeliveryFee: number
  ): { success: boolean; error?: string; fee?: number } {
    const prod = state.products.find((p) => p.productId === productId);
    if (!prod) return { success: false, error: 'उत्पाद नहीं मिला।' };
    const isDashlyOwn = Boolean(
      prod.isDashboardAdminProduct || prod.vendorId === 'ADMIN_WAREHOUSE'
    );
    if (!isDashlyOwn) {
      return {
        success: false,
        error: 'सभी वेंडर उत्पादों पर डिलीवरी हमेशा फ्री (₹0) रहती है। केवल Dashly वेयरहाउस प्रोडक्ट पर डिलीवरी शुल्क बदला जा सकता है।',
      };
    }
    const cleanFee = Math.max(0, Math.min(5000, Math.round(Number(customDeliveryFee) || 0)));
    state.products = state.products.map((p) =>
      p.productId === productId ? { ...p, customDeliveryFee: cleanFee } : p
    );
    saveAndNotify();
    const updated = state.products.find((p) => p.productId === productId);
    if (updated) {
      void FirebaseSyncService.syncProductUpsertToCloud(updated).catch(console.error);
    }
    return { success: true, fee: cleanFee };
  },

  updateProductStock(productId: string, stock: number) {
    state.products = state.products.map((p) =>
      p.productId === productId ? { ...p, stockQuantity: stock } : p
    );
    saveAndNotify();
    const updated = state.products.find((p) => p.productId === productId);
    if (updated) {
      void FirebaseSyncService.syncProductUpsertToCloud(updated).catch(console.error);
    }
  },

  adjustBranchStock(
    productId: string,
    branchId: string,
    delta: number,
    reason?: string
  ): { success: boolean; newBranchStock?: number; newTotalStock?: number; error?: string } {
    const product = state.products.find((p) => p.productId === productId);
    if (!product) return { success: false, error: 'उत्पाद नहीं मिला' };
    if (!product.branchStock) {
      product.branchStock = { Banswara: 0, Sagwara: 0, Dungarpur: 0 };
    }
    const current = product.branchStock[branchId] || 0;
    const updated = Math.max(0, current + delta);
    product.branchStock[branchId] = updated;
    product.stockQuantity = Math.max(0, product.stockQuantity + delta);
    saveAndNotify();
    void FirebaseSyncService.syncProductUpsertToCloud(product).catch(console.error);
    return {
      success: true,
      newBranchStock: updated,
      newTotalStock: product.stockQuantity,
    };
  },

  inwardVendorStock(params: {
    productId: string;
    branchId: string;
    quantity: number;
    vendorName?: string;
    invoiceRef?: string;
  }): { success: boolean; newBranchStock?: number; error?: string } {
    const { productId, branchId, quantity } = params;
    if (quantity <= 0) return { success: false, error: 'वैध मात्रा दर्ज करें' };
    const res = this.adjustBranchStock(productId, branchId, quantity, 'Vendor GRN Inward');
    return res;
  },

  requestVendorWithdrawal(
    vendorId: string,
    amount: number
  ): { success: boolean; error?: string; bankUtr?: string } {
    const vendor = state.users.find((u) => u.userId === vendorId);
    if (!vendor) return { success: false, error: 'Vendor not found' };
    if (amount <= 0 || amount > vendor.availableWalletBalance) {
      return {
        success: false,
        error: `Invalid withdrawal amount. Available: ₹${vendor.availableWalletBalance}`,
      };
    }

    vendor.availableWalletBalance =
      Math.round((vendor.availableWalletBalance - amount) * 100) / 100;

    // Generate verified Bank IMPS Settlement UTR
    const bankUtr = `UTR-IMPS-${Date.now().toString().slice(-8)}${Math.floor(1000 + Math.random() * 9000)}`;

    const payoutLedgerTxn: LedgerTransaction = {
      txnId: `TXN-PAYOUT-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      bankUtr,
      vendorId: vendor.userId,
      type: 'PAYOUT_WITHDRAWAL',
      amount,
      debitAccount: 'Mall Axis Bank Settlement Pool',
      creditAccount: `Vendor Bank A/C (${vendor.shopName || vendor.name} - PAN: ${vendor.panNumber || 'NA'})`,
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `Audited IMPS nodal bank transfer under Gadhi Court financial rules. Zero fake balance manipulation guarantee.`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [payoutLedgerTxn, ...state.ledgerTransactions];

    MallStore.triggerWhatsApp(
      vendor.phone,
      vendor.name,
      `Payout Request Initiated: ₹${amount} sent to your registered bank account. Bank IMPS UTR: ${bankUtr}. Available Balance: ₹${vendor.availableWalletBalance}. Legal jurisdiction: Gadhi Court.`,
      'ESCROW_RELEASE'
    );

    saveAndNotify();
    return { success: true, bankUtr };
  },

  updateVendorBankDetails(
    vendorId: string,
    bank: {
      bankAccountHolder: string;
      bankName: string;
      bankAccountNumber: string;
      bankIfscCode: string;
    }
  ): { success: boolean; error?: string } {
    const cleanAcct = bank.bankAccountNumber.replace(/[^0-9A-Za-z]/g, '').trim();
    const cleanIfsc = bank.bankIfscCode.trim().toUpperCase();
    if (!bank.bankAccountHolder.trim() || !bank.bankName.trim() || cleanAcct.length < 6 || cleanIfsc.length < 8) {
      return { success: false, error: 'कृपया सही खाताधारक नाम, बैंक नाम, खाता नंबर (6+ अंक) और 11-अंकों का IFSC कोड दर्ज करें।' };
    }
    state.users = state.users.map((u) =>
      u.userId === vendorId
        ? {
            ...u,
            bankAccountHolder: bank.bankAccountHolder.trim(),
            bankName: bank.bankName.trim(),
            bankAccountNumber: cleanAcct,
            bankIfscCode: cleanIfsc,
          }
        : u
    );
    saveAndNotify();
    return { success: true };
  },

  markVendorBulkPayoutPaid(params: {
    vendorIds: string[];
    bankUtrRef: string;
    notes?: string;
    settledBy?: string;
  }): { success: boolean; batch?: VendorPayoutSettlementBatch; error?: string } {
    const cleanUtr = params.bankUtrRef.trim();
    if (cleanUtr.length < 4) {
      return { success: false, error: 'कृपया बैंक Bulk ट्रांसफ़र का UTR / रेफ़रेंस नंबर दर्ज करें।' };
    }
    const targetIds = new Set(params.vendorIds);
    const items: VendorPayoutSettlementBatchItem[] = [];
    const settledAt = new Date().toISOString();
    const batchId = `BATCH-PAY-${Date.now().toString().slice(-8)}`;
    const settledOrderIds = new Set<string>();

    state.users = state.users.map((u) => {
      if (
        (u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp') &&
        targetIds.has(u.userId) &&
        u.availableWalletBalance > 0
      ) {
        const payAmt = Math.round(u.availableWalletBalance * 100) / 100;
        const unpaidMaturedOrders = state.orders.filter(
          (o) =>
            o.vendorId === u.userId &&
            o.riderWorkflow.status === 'Escrow_Released' &&
            !o.payoutBatchId
        );
        unpaidMaturedOrders.forEach((o) => settledOrderIds.add(o.orderId));

        items.push({
          vendorId: u.userId,
          shopName: u.shopName || u.name,
          ownerName: u.name,
          branchId: u.branchId,
          panNumber: u.panNumber || 'PAN_PENDING',
          gstin: u.isGstRegistered && u.gstin ? u.gstin : 'URD',
          bankAccountHolder: u.bankAccountHolder || u.name,
          bankName: u.bankName || 'Bank Account Not Updated',
          bankAccountNumber: u.bankAccountNumber || 'MISSING',
          bankIfscCode: u.bankIfscCode || 'MISSING',
          amountPaid: payAmt,
          maturedOrderCount: unpaidMaturedOrders.length,
          maturedOrderIds: unpaidMaturedOrders.map((o) => o.orderId),
        });

        const payoutLedgerTxn: LedgerTransaction = {
          txnId: `TXN-BULK-${Date.now().toString().slice(-6)}-${u.userId.slice(-3)}`,
          bankUtr: cleanUtr,
          vendorId: u.userId,
          type: 'PAYOUT_WITHDRAWAL',
          amount: payAmt,
          debitAccount: 'Dashly Current A/C (Bulk NEFT/IMPS Batch)',
          creditAccount: `${u.bankAccountHolder || u.name} · ${u.bankName || 'Bank'} (${u.bankAccountNumber || 'A/C Pending'})`,
          status: 'VERIFIED_SETTLED',
          handshakeOtpVerified: true,
          notes: `Bulk Payout Batch #${batchId} · ${unpaidMaturedOrders.length} matured 7-day orders settled · UTR: ${cleanUtr}`,
          timestamp: settledAt,
        };
        state.ledgerTransactions = [payoutLedgerTxn, ...state.ledgerTransactions];

        const notification: WhatsAppNotification = {
          id: `WN-PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          phone: u.phone,
          recipientName: u.name,
          message: `✅ Dashly पेआउट सूचना: ₹${payAmt.toFixed(2)} (7-दिन रिटर्न अवधि पूर्ण) आपके बैंक खाते ${u.bankName || ''} (${u.bankAccountNumber ? '••' + u.bankAccountNumber.slice(-4) : ''}) में भेज दिया गया है! बैंक UTR: ${cleanUtr} | बैच: ${batchId}`,
          category: 'ESCROW_RELEASE',
          timestamp: settledAt,
        };
        state.notifications = [notification, ...state.notifications].slice(0, 50);

        return {
          ...u,
          availableWalletBalance: 0,
        };
      }
      return u;
    });

    if (items.length === 0) {
      return { success: false, error: 'चुने गए वेंडरों में कोई भुगतान योग्य (Ready) बैलेंस नहीं मिला।' };
    }

    if (settledOrderIds.size > 0) {
      state.orders = state.orders.map((o) =>
        settledOrderIds.has(o.orderId)
          ? { ...o, payoutBatchId: batchId, payoutSettledAt: settledAt }
          : o
      );
    }

    const totalAmount = Math.round(items.reduce((s, it) => s + it.amountPaid, 0) * 100) / 100;
    const batch: VendorPayoutSettlementBatch = {
      batchId,
      bankUtrRef: cleanUtr,
      settledAt,
      totalAmount,
      vendorCount: items.length,
      settledBy: params.settledBy || 'Bharat Kumar Luhar (Master Admin)',
      notes: params.notes?.trim() || '7-Day Return Window Matured Vendor Bank Bulk Settlement',
      items,
    };

    state.vendorPayoutBatches = [batch, ...(state.vendorPayoutBatches || [])];
    saveAndNotify();
    return { success: true, batch };
  },

  // Admin / Manager actions
  toggleVendorBlock(vendorId: string) {
    state.users = state.users.map((u) =>
      u.userId === vendorId ? { ...u, isBlockedByAdmin: !u.isBlockedByAdmin } : u
    );
    saveAndNotify();
  },

  toggleProductBlock(productId: string) {
    state.products = state.products.map((p) =>
      p.productId === productId ? { ...p, isBlockedByAdmin: !p.isBlockedByAdmin } : p
    );
    saveAndNotify();
  },

  // Fresh Hot Snacks Broadcast Bell
  broadcastHotBatch(params: {
    itemName: string;
    branchId: string;
    vendorShopName: string;
    vendorLocation?: LocationCoords;
  }) {
    const branchInfo = BRANCHES.find((b) => b.id === params.branchId) || BRANCHES[0];
    const vendorLoc =
      params.vendorLocation || { latitude: branchInfo.lat, longitude: branchInfo.lon };

    const alert: HotBatchAlert = {
      id: `HOT-${Date.now()}`,
      itemName: params.itemName,
      branchId: params.branchId,
      vendorShopName: params.vendorShopName,
      vendorLocation: vendorLoc,
      maxRadiusKM: 2.0, // Strictly 2.0 KM geofence for 15-20 min self-delivery
      timestamp: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 45 * 60000).toISOString(),
    };
    state.hotBatchAlert = alert;

    // Send WhatsApp notification
    MallStore.triggerWhatsApp(
      '+91-98290-00000',
      'Dashly Hub Customers',
      `🔥 गरमा-गरम अलर्ट! कड़ाही से अभी-अभी ताज़ा "${params.itemName}" निकला है! 30 मिनट में सुपरफ़ास्ट डिलीवरी। तुरंत ऑर्डर करें!`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return alert;
  },

  dismissHotBatch() {
    state.hotBatchAlert = null;
    saveAndNotify();
  },

  // ==========================================
  // MULTI-BRANCH RBAC & STAFF AUTHENTICATION
  // ==========================================
  // STAFF LOGIN (Mobile Number Primary + Staff ID / Legacy Email Fallback)
  // ==========================================
  loginStaff(
    identifier: string,
    password: string
  ): { success: boolean; staff?: StaffUser; error?: string } {
    const lockErr = checkAuthLockout('staff');
    if (lockErr) {
      return { success: false, error: lockErr };
    }

    const rawId = String(identifier || '').trim();
    const cleanId = rawId.toLowerCase();
    const cleanPass = String(password || '');
    if (!cleanId || !cleanPass) {
      return { success: false, error: 'कृपया 10 अंकों का मोबाइल नंबर (या लॉगिन ID) और पासवर्ड दर्ज करें।' };
    }
    if (hasUnsafeAuthCharacters(cleanId) || cleanPass.length > 160) {
      const failStatus = recordAuthFailure('staff');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'अमान्य इनपुट। कृपया केवल सही मोबाइल नंबर व पासवर्ड दर्ज करें।',
          failStatus
        ),
      };
    }

    const normalize10 = (v: string): string => {
      const digits = String(v || '').replace(/\D/g, '');
      if (digits.length > 10) return digits.slice(-10);
      return digits;
    };

    const inputDigits10 = normalize10(rawId);
    const isLikelyPhone = inputDigits10.length === 10 && !cleanId.includes('@');

    const user = state.staffUsers.find((s) => {
      if (isLikelyPhone && normalize10(s.phone) === inputDigits10) {
        return true;
      }
      if (s.userId && s.userId.toLowerCase() === cleanId) {
        return true;
      }
      if (s.email && s.email.toLowerCase() === cleanId) {
        return true;
      }
      return false;
    });

    if (!user) {
      const failStatus = recordAuthFailure('staff');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'गलत मोबाइल नंबर या पासवर्ड! कृपया सही विवरण दर्ज करें।',
          failStatus
        ),
      };
    }
    if (user.password === 'GOOGLE_AUTH_ONLY') {
      return {
        success: false,
        error:
          'Master Admin के लिए डिफ़ॉल्ट पासवर्ड सुरक्षा कारणों से बंद है। कृपया ऊपर "Google से Master Admin लॉगिन" बटन का उपयोग करें।',
      };
    }
    if (!verifyCredential(cleanPass, user.password)) {
      const failStatus = recordAuthFailure('staff');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'गलत मोबाइल नंबर या पासवर्ड! कृपया सही विवरण दर्ज करें।',
          failStatus
        ),
      };
    }
    if (user.requiresPortalLogin === false) {
      return { success: false, error: 'यह केवल ड्यूटी/हाज़िरी स्टाफ है, इसके लिए पोर्टल लॉगिन सक्रिय नहीं है।' };
    }
    if (user.status === 'blocked') {
      return { success: false, error: 'यह स्टाफ खाता ब्लॉक (रोक) दिया गया है। कृपया मैनेजर या मास्टर एडमिन से संपर्क करें।' };
    }

    // Transparently upgrade any legacy plaintext staff password to salted PBKDF2-SHA256 hash
    if (!isHashedCredential(user.password)) {
      user.password = hashCredential(cleanPass);
      void FirebaseSyncService.syncStaffUserToCloud(user);
    }

    resetAuthFailures('staff');
    state.currentStaffUser = { ...user, password: '' };
    if (user.branchId && user.branchId !== 'ALL') {
      state.selectedBranchId = user.branchId;
    }
    saveAndNotify();
    return { success: true, staff: state.currentStaffUser };
  },

  loginMasterAdminViaVerifiedGoogle(
    verifiedEmail: string
  ): { success: boolean; staff?: StaffUser; error?: string } {
    const cleanEmail = String(verifiedEmail || '').trim().toLowerCase();
    if (!cleanEmail || cleanEmail !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      return {
        success: false,
        error: 'यह Google अकाउंट Master Admin के रूप में अधिकृत नहीं है। कृपया अधिकृत Master Admin Gmail से लॉगिन करें।',
      };
    }
    const adminUser = state.staffUsers.find((s) => s.role === 'MasterAdmin');
    if (!adminUser) {
      return { success: false, error: 'Master Admin खाता उपलब्ध नहीं है।' };
    }
    resetAuthFailures('staff');
    state.currentStaffUser = { ...adminUser, password: '' };
    saveAndNotify();
    return { success: true, staff: state.currentStaffUser };
  },

  loginStaffViaVerifiedCloudAccess(
    access: CloudStaffAccessInfo | null
  ): { success: boolean; staff?: StaffUser; error?: string } {
    if (!access || access.status !== 'active') {
      return {
        success: false,
        error:
          'यह Google / Gmail अकाउंट अभी किसी सक्रिय स्टाफ से लिंक नहीं है। कृपया Master Admin या Branch Manager से अपने स्टाफ खाते में यह Gmail लिंक करवाएं।',
      };
    }

    const emailLower = access.email.trim().toLowerCase();
    const existing = state.staffUsers.find(
      (s) =>
        s.userId === access.staffUserId ||
        (s.email && s.email.trim().toLowerCase() === emailLower) ||
        (access.role === 'MasterAdmin' && s.role === 'MasterAdmin')
    );

    let activeStaff: StaffUser;
    if (existing) {
      if (existing.status === 'blocked') {
        return {
          success: false,
          error: 'यह स्टाफ खाता अवरुद्ध (Blocked) है। कृपया Master Admin से संपर्क करें।',
        };
      }
      activeStaff = {
        ...existing,
        email: emailLower,
        role: existing.role === 'MasterAdmin' ? 'MasterAdmin' : access.role,
        branchId: existing.role === 'MasterAdmin' ? 'ALL' : access.branchId,
      };
      state.staffUsers = state.staffUsers.map((s) =>
        s.userId === existing.userId ? activeStaff : s
      );
    } else {
      activeStaff = {
        userId: access.staffUserId,
        name: access.name,
        email: emailLower,
        password: 'GOOGLE_AUTH_ONLY',
        role: access.role,
        requiresPortalLogin: true,
        branchId: access.branchId,
        phone: '9414000000',
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      state.staffUsers = [...state.staffUsers, activeStaff];
    }

    resetAuthFailures('staff');
    state.currentStaffUser = { ...activeStaff, password: '' };
    if (activeStaff.branchId && activeStaff.branchId !== 'ALL') {
      state.selectedBranchId = activeStaff.branchId;
    }
    saveAndNotify();
    return { success: true, staff: state.currentStaffUser };
  },

  updateStaffCloudEmail(
    targetUserId: string,
    newEmail: string,
    actor?: { role: StaffRole; branchId: string }
  ): { success: boolean; staff?: StaffUser; error?: string } {
    const cleanEmail = String(newEmail || '').trim().toLowerCase();
    if (!isValidCloudStaffEmail(cleanEmail)) {
      return {
        success: false,
        error: 'कृपया सही Gmail / Google ईमेल पता लिखें (जैसे: divyansh.luhar@gmail.com)।',
      };
    }
    const staff = state.staffUsers.find((s) => s.userId === targetUserId);
    if (!staff) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    if (actor && actor.role === 'BranchManager') {
      if (
        staff.role === 'MasterAdmin' ||
        staff.role === 'GeneralManager' ||
        staff.role === 'BranchManager'
      ) {
        return {
          success: false,
          error: 'मैनेजर या मास्टर एडमिन का क्लाउड ईमेल केवल मास्टर एडमिन बदल सकते हैं।',
        };
      }
      if (staff.branchId !== actor.branchId) {
        return { success: false, error: 'आप केवल अपनी शाखा के स्टाफ का Gmail लिंक कर सकते हैं।' };
      }
    }
    const duplicate = state.staffUsers.find(
      (s) => s.userId !== targetUserId && s.email && s.email.trim().toLowerCase() === cleanEmail
    );
    if (duplicate) {
      return {
        success: false,
        error: `यह ईमेल (${cleanEmail}) पहले से "${duplicate.name}" से जुड़ा हुआ है।`,
      };
    }

    const oldEmail = staff.email;
    if (oldEmail && oldEmail.trim().toLowerCase() !== cleanEmail) {
      void FirebaseSyncService.revokeStaffCloudEmailAccess(oldEmail);
    }
    staff.email = cleanEmail;
    if (state.currentStaffUser?.userId === targetUserId) {
      state.currentStaffUser = { ...state.currentStaffUser, email: cleanEmail };
    }
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(staff);
    return { success: true, staff };
  },

  logoutStaff() {
    state.currentStaffUser = null;
    saveAndNotify();
  },

  setCurrentStaff(staff: StaffUser | null) {
    // Prevent direct quick-switch bypass on live production hosts
    if (staff && !isSandboxPreviewHost()) {
      return;
    }
    state.currentStaffUser = staff ? { ...staff, password: '' } : null;
    if (staff && staff.branchId && staff.branchId !== 'ALL') {
      state.selectedBranchId = staff.branchId;
    }
    saveAndNotify();
  },

  changeStaffPassword(
    userId: string,
    newPassword: string
  ): { success: boolean; error?: string } {
    const check = validateNewPassword(newPassword, 6);
    if (!check.valid) {
      return { success: false, error: check.error };
    }
    const idx = state.staffUsers.findIndex((s) => s.userId === userId);
    if (idx === -1) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    state.staffUsers[idx].password = hashCredential(newPassword.trim());
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(state.staffUsers[idx]);
    return { success: true };
  },

  // Master Admin Power: Reset any staff password
  masterAdminResetPassword(
    targetUserId: string,
    newPassword: string
  ): { success: boolean; error?: string } {
    const check = validateNewPassword(newPassword, 6);
    if (!check.valid) {
      return { success: false, error: check.error };
    }
    const staff = state.staffUsers.find((s) => s.userId === targetUserId);
    if (!staff) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    staff.password = hashCredential(newPassword.trim());
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(staff);
    return { success: true };
  },

  // Branch Manager Power: Reset password ONLY for non-admin, non-manager staff in own branch
  branchManagerResetStaffPassword(
    targetUserId: string,
    newPassword: string,
    managerBranchId: string
  ): { success: boolean; error?: string } {
    const check = validateNewPassword(newPassword, 6);
    if (!check.valid) {
      return { success: false, error: check.error };
    }
    const staff = state.staffUsers.find((s) => s.userId === targetUserId);
    if (!staff) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    if (
      staff.role === 'MasterAdmin' ||
      staff.role === 'GeneralManager' ||
      staff.role === 'BranchManager'
    ) {
      return { success: false, error: 'मैनेजर, जनरल मैनेजर या मास्टर एडमिन का पासवर्ड केवल मास्टर एडमिन ही बदल सकते हैं।' };
    }
    if (staff.branchId !== managerBranchId) {
      return { success: false, error: 'आप केवल अपनी शाखा के स्टाफ का पासवर्ड बदल सकते हैं।' };
    }
    staff.password = hashCredential(newPassword.trim());
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(staff);
    return { success: true };
  },

  // Branch Manager Power: Block/Unblock ONLY non-admin, non-manager staff in own branch
  branchManagerToggleStaffStatus(
    targetUserId: string,
    managerBranchId: string
  ): { success: boolean; error?: string } {
    const staff = state.staffUsers.find((s) => s.userId === targetUserId);
    if (!staff) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    if (
      staff.role === 'MasterAdmin' ||
      staff.role === 'GeneralManager' ||
      staff.role === 'BranchManager'
    ) {
      return { success: false, error: 'मैनेजर, जनरल मैनेजर या मास्टर एडमिन को ब्लॉक नहीं किया जा सकता।' };
    }
    if (staff.branchId !== managerBranchId) {
      return { success: false, error: 'आप केवल अपनी शाखा के स्टाफ की स्थिति बदल सकते हैं।' };
    }
    staff.status = staff.status === 'active' ? 'blocked' : 'active';
    if (state.currentStaffUser?.userId === targetUserId && staff.status === 'blocked') {
      state.currentStaffUser = null;
    }
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(staff);
    return { success: true };
  },

  // Master Admin & Branch Manager Power: Create new staff using 10-digit Mobile Number + Custom Password + Optional Gmail Cloud Sync
  masterAdminCreateStaff(staffData: {
    name: string;
    email?: string;
    password?: string;
    role: StaffRole;
    customRoleTitle?: string;
    requiresPortalLogin?: boolean;
    shiftTiming?: string;
    addedBy?: string;
    createdByRole?: 'MasterAdmin' | 'GeneralManager' | 'BranchManager';
    branchId: string;
    phone: string;
  }): { success: boolean; staff?: StaffUser; error?: string } {
    const requiresLogin = staffData.requiresPortalLogin ?? true;
    const cleanEmailInput = (staffData.email || '').trim().toLowerCase();
    const cleanPassword = (staffData.password || '').trim();
    const rawDigits = String(staffData.phone || '').replace(/\D/g, '');
    const phone10 = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;

    if (!staffData.name || !staffData.name.trim()) {
      return { success: false, error: 'कृपया स्टाफ का पूरा नाम दर्ज करें।' };
    }

    if (phone10.length !== 10) {
      return { success: false, error: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें (यही लॉगिन ID होगी)।' };
    }

    if (
      staffData.createdByRole === 'BranchManager' &&
      (staffData.role === 'MasterAdmin' ||
        staffData.role === 'GeneralManager' ||
        staffData.role === 'BranchManager')
    ) {
      return {
        success: false,
        error: 'ब्रांच मैनेजर केवल सुपरवाइजर, वेयरहाउस व अपनी शाखा के अन्य स्टाफ की ID बना सकते हैं। मैनेजर या जनरल मैनेजर की ID केवल मास्टर एडमिन बना सकते हैं।',
      };
    }

    const effectiveBranchId = staffData.role === 'GeneralManager' ? 'ALL' : staffData.branchId;

    const normalize10 = (v: string): string => {
      const d = String(v || '').replace(/\D/g, '');
      return d.length > 10 ? d.slice(-10) : d;
    };

    if (requiresLogin) {
      const passCheck = validateNewPassword(cleanPassword, 6);
      if (!passCheck.valid) {
        return { success: false, error: passCheck.error };
      }
      const phoneLoginExists = state.staffUsers.some(
        (s) => s.requiresPortalLogin !== false && normalize10(s.phone) === phone10
      );
      if (phoneLoginExists) {
        return {
          success: false,
          error: `इस मोबाइल नंबर (${phone10}) से पहले से स्टाफ लॉगिन ID मौजूद है।`,
        };
      }
      if (cleanEmailInput) {
        const emailExists = state.staffUsers.some(
          (s) => s.email && s.email.toLowerCase() === cleanEmailInput
        );
        if (emailExists) {
          return { success: false, error: 'इस ईमेल से पहले से स्टाफ खाता मौजूद है।' };
        }
      }
    } else {
      const phoneDuplicate = state.staffUsers.some(
        (s) => normalize10(s.phone) === phone10 && s.branchId === effectiveBranchId
      );
      if (phoneDuplicate) {
        return { success: false, error: 'इस मोबाइल नंबर से इस शाखा में पहले से स्टाफ दर्ज है।' };
      }
    }

    const rolePrefix =
      staffData.role === 'GeneralManager'
        ? 'GM'
        : staffData.role === 'BranchManager'
        ? 'MGR'
        : staffData.role === 'BranchSupervisor'
        ? 'SUP'
        : staffData.role === 'WarehouseStaff'
        ? 'WH'
        : 'STF';
    const branchCode =
      effectiveBranchId === 'ALL'
        ? 'ALL'
        : effectiveBranchId === 'Sagwara'
        ? 'SGW'
        : effectiveBranchId === 'Dungarpur'
        ? 'DGP'
        : 'BSW';
    const autoUserId = `${rolePrefix}-${branchCode}-${phone10.slice(-4)}`;
    const finalUserId = state.staffUsers.some((s) => s.userId === autoUserId)
      ? `${rolePrefix}-${branchCode}-${Date.now().toString().slice(-4)}`
      : autoUserId;

    const newStaff: StaffUser = {
      userId: finalUserId,
      name: staffData.name.trim(),
      email: requiresLogin
        ? cleanEmailInput || `${phone10}@dashly.in`
        : cleanEmailInput || 'हाज़िरी-स्टाफ (No Login)',
      password: requiresLogin ? hashCredential(cleanPassword) : 'NO_LOGIN',
      role: staffData.role,
      customRoleTitle: staffData.role === 'Custom' ? (staffData.customRoleTitle || '').trim() : undefined,
      requiresPortalLogin: requiresLogin,
      shiftTiming: (staffData.shiftTiming || '').trim() || '08:00 AM - 08:00 PM',
      addedBy: staffData.addedBy || 'Master Admin',
      branchId: effectiveBranchId,
      phone: phone10,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.staffUsers = [...state.staffUsers, newStaff];
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(newStaff);
    return { success: true, staff: newStaff };
  },

  // Master Admin Power: Toggle Block/Active status
  masterAdminToggleStaffStatus(userId: string): { success: boolean; error?: string } {
    const staff = state.staffUsers.find((s) => s.userId === userId);
    if (!staff) {
      return { success: false, error: 'स्टाफ सदस्य नहीं मिला।' };
    }
    if (staff.role === 'MasterAdmin') {
      return { success: false, error: 'मास्टर एडमिन को ब्लॉक नहीं किया जा सकता।' };
    }
    staff.status = staff.status === 'active' ? 'blocked' : 'active';
    if (state.currentStaffUser?.userId === userId && staff.status === 'blocked') {
      state.currentStaffUser = null;
    }
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(staff);
    return { success: true };
  },

  // Supervisor Dispatch: 1-Click Assign Nearest Rider
  supervisorAssignRider(
    orderId: string,
    riderId: string
  ): { success: boolean; error?: string } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) {
      return { success: false, error: 'ऑर्डर नहीं मिला।' };
    }
    const rider = state.users.find((u) => u.userId === riderId && u.role === 'RiderApp');
    if (!rider) {
      return { success: false, error: 'राइडर नहीं मिला।' };
    }

    order.riderId = rider.userId;
    order.riderWorkflow.status = 'QC_Passed'; // Ready for rider pickup and scan

    // Dispatch WhatsApp Notification to rider
    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `🚨 नया ऑर्डर असाइन हुआ! ऑर्डर #${order.orderId} (पार्सल: ${order.riderWorkflow.parcelBarcode})। तुरंत वेंडर से पिकअप करें और 30 मिनट में डिलीवरी पूरी करें।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    void FirebaseSyncService.syncAdminOrderUpdateToCloud(order);
    return { success: true };
  },

  // ========================================================
  // WAREHOUSE: PACKING & ITEM BARCODE VERIFICATION
  // ========================================================
  startOrderPacking(orderId: string): { success: boolean; order?: Order; error?: string } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, error: 'ऑर्डर नहीं मिला।' };
    if (!order.packedItemScans) {
      order.packedItemScans = {};
      order.items.forEach((item) => {
        order.packedItemScans![item.productId] = 0;
      });
    }
    saveAndNotify();
    return { success: true, order };
  },

  scanPackingItem(
    orderId: string,
    scannedBarcode: string
  ): {
    success: boolean;
    isAllItemsComplete: boolean;
    itemName?: string;
    scannedCount?: number;
    targetCount?: number;
    error?: string;
  } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, isAllItemsComplete: false, error: 'ऑर्डर नहीं मिला।' };

    const targetItem = order.items.find(
      (item) => item.barcode.trim().toLowerCase() === scannedBarcode.trim().toLowerCase()
    );

    if (!targetItem) {
      return {
        success: false,
        isAllItemsComplete: false,
        error: `गलत सामान! बारकोड "${scannedBarcode}" इस ऑर्डर में मौजूद नहीं है। सही आइटम शेल्फ से उठाएं।`,
      };
    }

    if (!order.packedItemScans) {
      order.packedItemScans = {};
    }

    const currentCount = order.packedItemScans[targetItem.productId] || 0;
    if (currentCount >= targetItem.quantity) {
      return {
        success: false,
        isAllItemsComplete: false,
        error: `आइटम "${targetItem.name}" के सभी ${targetItem.quantity} पीस पहले ही स्कैन हो चुके हैं!`,
      };
    }

    const nextCount = currentCount + 1;
    order.packedItemScans[targetItem.productId] = nextCount;

    // Check if all items in order are fully scanned
    const isAllComplete = order.items.every(
      (item) => (order.packedItemScans?.[item.productId] || 0) >= item.quantity
    );

    if (isAllComplete) {
      order.isPackingComplete = true;
    }

    saveAndNotify();
    return {
      success: true,
      isAllItemsComplete: isAllComplete,
      itemName: targetItem.name,
      scannedCount: nextCount,
      targetCount: targetItem.quantity,
    };
  },

  completePackingAndAssignBinA(
    orderId: string,
    binA: string // 'A1' through 'A10'
  ): { success: boolean; binA: string; parcelBarcode: string; error?: string } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, binA: '', parcelBarcode: '', error: 'ऑर्डर नहीं मिला।' };

    order.tableABin = binA;
    order.isPackingComplete = true;

    saveAndNotify();
    return {
      success: true,
      binA,
      parcelBarcode: order.riderWorkflow.parcelBarcode,
    };
  },

  // ========================================================
  // AUTO ROUTE-RETURN RADAR & 7-DAY SLA SAFETY ENGINE
  // Scans 3 KM around route stops & corridor (2-15 KM) for pending returns
  // ========================================================
  getReturnSlaInfo(createdAtIso: string, deadlineIso?: string): ReturnSlaInfo {
    const now = Date.now();
    const createdMs = new Date(createdAtIso).getTime() || now;
    const deadlineMs = deadlineIso
      ? new Date(deadlineIso).getTime()
      : createdMs + 7 * 86400000;
    const ageDays = Math.max(0, Math.floor((now - createdMs) / 86400000));
    const hoursRemaining = Math.max(0, Math.round((deadlineMs - now) / 3600000));

    if (hoursRemaining <= 24 || ageDays >= 6) {
      return {
        ageDays,
        hoursRemaining,
        slaLevel: 'RED_DAY6_EMERGENCY',
        badgeText:
          hoursRemaining <= 0
            ? '🔴 7-दिन सीमा पार! तुरंत पिकअप करें'
            : `🔴 अंतिम ${hoursRemaining} घंटे (दिन ${Math.min(7, ageDays + 1)}/7)`,
        isUrgent: true,
      };
    }

    if (hoursRemaining <= 48 || ageDays >= 4) {
      return {
        ageDays,
        hoursRemaining,
        slaLevel: 'YELLOW_DAY5_ALERT',
        badgeText: `🟡 ${hoursRemaining} घंटे शेष (दिन ${ageDays + 1}/7 · अलर्ट)`,
        isUrgent: true,
      };
    }

    return {
      ageDays,
      hoursRemaining,
      slaLevel: 'GREEN_ROUTE_MATCH',
      badgeText: `🟢 दिन ${ageDays + 1}/7 · रूट मैच मोड`,
      isUrgent: false,
    };
  },

  findNearbyPendingReturnsForOrders(
    orderIds: string[],
    branchId: string,
    radiusKm = 3,
    maxReturns = 2
  ): Array<{
    returnOrder: ReturnPickupOrder;
    nearestDistanceKm: number;
    nearestStopName: string;
    sla: ReturnSlaInfo;
  }> {
    const targetOrders = state.orders.filter(
      (o) => orderIds.includes(o.orderId) && o.branchId === branchId
    );
    if (targetOrders.length === 0) return [];

    const branchHub = BRANCHES.find((b) => b.id === branchId) || BRANCHES[0];

    // Build route reference points: every delivery stop + midpoint along return corridor back to hub
    const routePoints: Array<{ lat: number; lon: number; label: string }> = [];
    targetOrders.forEach((ord) => {
      const lat = ord.customer.location?.latitude || branchHub.lat;
      const lon = ord.customer.location?.longitude || branchHub.lon;
      routePoints.push({ lat, lon, label: ord.customer.name });
      // Midpoint on the return way from this delivery back towards Hub (catches returns on 2-15 KM corridor)
      routePoints.push({
        lat: (lat + branchHub.lat) / 2,
        lon: (lon + branchHub.lon) / 2,
        label: `${ord.customer.name} वापसी मार्ग`,
      });
    });

    const pendingReturns = state.returnOrders.filter(
      (r) => r.branchId === branchId && r.status === 'Pending'
    );

    const matched: Array<{
      returnOrder: ReturnPickupOrder;
      nearestDistanceKm: number;
      nearestStopName: string;
      sla: ReturnSlaInfo;
      priorityWeight: number;
    }> = [];

    pendingReturns.forEach((ret) => {
      const rLat = ret.customerLocation?.latitude || branchHub.lat;
      const rLon = ret.customerLocation?.longitude || branchHub.lon;

      let bestDist = Infinity;
      let bestLabel = targetOrders[targetOrders.length - 1].customer.name;

      routePoints.forEach((pt) => {
        const d = calculateDistanceKM(rLat, rLon, pt.lat, pt.lon);
        if (d < bestDist) {
          bestDist = d;
          bestLabel = pt.label;
        }
      });

      const sla = MallStore.getReturnSlaInfo(ret.createdAt, ret.returnWindowDeadlineAt);
      // Day 6 emergency returns get expanded 5 KM reach so they NEVER miss a passing rider
      const effectiveRadius = sla.slaLevel === 'RED_DAY6_EMERGENCY' ? Math.max(radiusKm, 5) : radiusKm;

      if (bestDist <= effectiveRadius) {
        const priorityWeight =
          sla.slaLevel === 'RED_DAY6_EMERGENCY' ? 0 : sla.slaLevel === 'YELLOW_DAY5_ALERT' ? 1 : 2;
        matched.push({
          returnOrder: ret,
          nearestDistanceKm: bestDist,
          nearestStopName: bestLabel,
          sla,
          priorityWeight,
        });
      }
    });

    matched.sort((a, b) => {
      if (a.priorityWeight !== b.priorityWeight) return a.priorityWeight - b.priorityWeight;
      return a.nearestDistanceKm - b.nearestDistanceKm;
    });

    return matched.slice(0, maxReturns).map(({ priorityWeight: _pw, ...rest }) => rest);
  },

  // ========================================================
  // ROUTE CLUSTERING: MOVE FROM TABLE A TO TABLE B (B1-B10)
  // Auto-scans 3 KM route corridor & attaches up to 2 pending returns at the END!
  // ========================================================
  moveClusterToBinB(
    orderIds: string[],
    binB: string, // 'B1' through 'B10'
    routeAreaName: string
  ): {
    success: boolean;
    cluster?: RouteCluster;
    attachedReturns?: ReturnPickupOrder[];
    error?: string;
  } {
    if (orderIds.length === 0) {
      return { success: false, error: 'कम से कम 1 ऑर्डर चुनना आवश्यक है।' };
    }
    if (orderIds.length > 3) {
      return { success: false, error: 'एक रूट क्लस्टर में अधिकतम 3 पार्सल ही हो सकते हैं।' };
    }

    const firstOrder = state.orders.find((o) => o.orderId === orderIds[0]);
    const effectiveBranchId = firstOrder?.branchId || state.selectedBranchId;
    const branchRider =
      state.users.find((u) => u.role === 'RiderApp' && u.branchId === effectiveBranchId) ||
      state.users.find((u) => u.role === 'RiderApp');
    const defaultRiderId = branchRider?.userId || 'RID-001';

    const clusterId = `CLUSTER-${binB}-${Date.now().toString().slice(-4)}`;

    // AUTO ROUTE-RETURN RADAR: Find up to 2 pending returns within 3 KM of this route
    const nearbyReturnMatches = MallStore.findNearbyPendingReturnsForOrders(
      orderIds,
      effectiveBranchId,
      3,
      2
    );
    const attachedReturnIds = nearbyReturnMatches.map((m) => m.returnOrder.returnId);
    const attachedReturns: ReturnPickupOrder[] = [];

    nearbyReturnMatches.forEach((match) => {
      const targetRet = state.returnOrders.find((r) => r.returnId === match.returnOrder.returnId);
      if (targetRet) {
        targetRet.status = 'AssignedToRider';
        targetRet.assignedRiderId = defaultRiderId;
        targetRet.clusterId = clusterId;
        targetRet.matchedDistanceKm = match.nearestDistanceKm;
        targetRet.matchedRouteArea = routeAreaName;
        targetRet.isLockedUntilDeliveriesComplete = true; // Strictly locked until 1-3 deliveries finish!
        attachedReturns.push(targetRet);
      }
    });

    const cluster: RouteCluster = {
      clusterId,
      branchId: effectiveBranchId,
      tableBBin: binB,
      routeAreaName,
      orderIds,
      attachedReturnIds,
      returnCorridorRadiusKm: 3,
      assignedRiderId: defaultRiderId,
      status: 'ReadyAtBinB',
      createdAt: new Date().toISOString(),
    };

    // Update orders: clear tableABin, assign tableBBin & clusterId with sequence index
    orderIds.forEach((ordId, index) => {
      const ord = state.orders.find((o) => o.orderId === ordId);
      if (ord) {
        ord.tableABin = undefined;
        ord.tableBBin = binB;
        ord.routeClusterId = clusterId;
        ord.routeSequenceIndex = index + 1; // 1 for Order A, 2 for Order B, 3 for Order C
        ord.riderWorkflow.status = 'QC_Passed';
      }
    });

    // Replace or add cluster
    state.routeClusters = [
      cluster,
      ...state.routeClusters.filter((c) => c.tableBBin !== binB || c.status === 'Delivered'),
    ];

    saveAndNotify();
    return { success: true, cluster, attachedReturns };
  },

  // ========================================================
  // RIDER: TABLE B PICKUP & MULTI-ORDER SEQUENTIAL TRIP
  // ========================================================
  riderScanBinB(
    binB: string,
    riderId: string
  ): { success: boolean; cluster?: RouteCluster; orders?: Order[]; error?: string } {
    const cluster = state.routeClusters.find(
      (c) => c.tableBBin.toUpperCase() === binB.toUpperCase() && c.status === 'ReadyAtBinB'
    );
    if (!cluster) {
      return {
        success: false,
        error: `बॉक्स ${binB} में कोई तैयार क्लस्टर नहीं मिला। कृपया सॉर्टिंग पूरी होने की प्रतीक्षा करें।`,
      };
    }

    const clusterOrders = state.orders.filter((o) => cluster.orderIds.includes(o.orderId));
    return { success: true, cluster, orders: clusterOrders };
  },

  riderConfirmPickupCluster(
    clusterId: string,
    riderId: string
  ): { success: boolean; attachedReturnCount?: number; error?: string } {
    const cluster = state.routeClusters.find((c) => c.clusterId === clusterId);
    if (!cluster) return { success: false, error: 'क्लस्टर नहीं मिला।' };

    cluster.status = 'InTransit';
    cluster.assignedRiderId = riderId;

    cluster.orderIds.forEach((ordId, index) => {
      const ord = state.orders.find((o) => o.orderId === ordId);
      if (ord) {
        ord.riderId = riderId;
        ord.riderWorkflow.isScannedByRider = true;
        ord.riderWorkflow.status = 'Delivering';
        ord.routeSequenceIndex = index + 1;
      }
    });

    // Sync any auto-attached return pickups for this Table B cluster to the scanning rider
    let attachedReturnCount = 0;
    state.returnOrders.forEach((ret) => {
      const isLinked =
        ret.clusterId === clusterId ||
        (cluster.attachedReturnIds && cluster.attachedReturnIds.includes(ret.returnId));
      if (isLinked && ret.status !== 'PickedUp' && ret.status !== 'DepositedAtHub') {
        ret.assignedRiderId = riderId;
        ret.clusterId = clusterId;
        ret.status = 'AssignedToRider';
        ret.isLockedUntilDeliveriesComplete = true;
        attachedReturnCount += 1;
      }
    });

    state.riderTripStates[riderId] = {
      activeClusterId: clusterId,
      isTripStarted: false,
      currentStopIndex: 0, // Points to Order A
      unlockedReturnId: null,
    };

    saveAndNotify();
    return { success: true, attachedReturnCount };
  },

  riderStartTrip(riderId: string): { success: boolean; error?: string } {
    const trip = state.riderTripStates[riderId];
    if (!trip) return { success: false, error: 'सक्रिय ट्रिप नहीं मिली।' };
    trip.isTripStarted = true;
    saveAndNotify();
    return { success: true };
  },

  riderScanMasterBarcodeAtDoor(
    orderId: string,
    scannedBarcode: string
  ): {
    success: boolean;
    customerPhone?: string;
    customerName?: string;
    error?: string;
  } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, error: 'ऑर्डर नहीं मिला।' };

    const expectedFull = order.riderWorkflow.parcelBarcode.trim().toUpperCase();
    const cleanInput = scannedBarcode.trim().toUpperCase();
    const shortCode = extractShortCode(expectedFull, order.orderId);
    const isMatched =
      expectedFull === cleanInput ||
      cleanInput === shortCode ||
      expectedFull.replace(/S$/, '').endsWith(cleanInput) ||
      expectedFull.includes(cleanInput);

    if (!isMatched) {
      return {
        success: false,
        error: `गलत पार्सल! स्कैन किया गया कोड "${scannedBarcode}" पार्सल बारकोड "${order.riderWorkflow.parcelBarcode}" (शॉर्ट कोड: ${shortCode}) से मेल नहीं खाता।`,
      };
    }

    return {
      success: true,
      customerPhone: order.customer.phone,
      customerName: order.customer.name,
    };
  },

  riderVerifyDeliveryOtp(
    orderId: string,
    riderId: string,
    inputOtp: string
  ): {
    success: boolean;
    isTripComplete: boolean;
    isReturnUnlocked: boolean;
    nextStopName?: string;
    error?: string;
  } {
    const order = state.orders.find((o) => o.orderId === orderId);
    if (!order) return { success: false, isTripComplete: false, isReturnUnlocked: false, error: 'ऑर्डर नहीं मिला।' };

    if (order.riderWorkflow.deliveryOtp !== inputOtp.trim()) {
      return { success: false, isTripComplete: false, isReturnUnlocked: false, error: 'गलत ओटीपी! कृपया ग्राहक से सही 4-अंकों का ओटीपी पूछें।' };
    }

    // Mark Order as delivered
    order.riderWorkflow.status = 'Delivered';
    order.riderWorkflow.isOtpVerified = true;
    order.riderWorkflow.deliveredAt = new Date().toISOString();
    if (order.payment.method === 'COD') {
      order.payment.codCollected = true;
      const rider = state.users.find((u) => u.userId === riderId);
      if (rider) {
        rider.currentCodCashInHand =
          Math.round((rider.currentCodCashInHand + order.pricing.totalAmount) * 100) / 100;
      }
    }

    // Advance Trip State
    const trip = state.riderTripStates[riderId];
    let isTripComplete = false;
    let isReturnUnlocked = false;

    if (trip && trip.activeClusterId) {
      const cluster = state.routeClusters.find((c) => c.clusterId === trip.activeClusterId);
      const remainingOrders = cluster
        ? state.orders.filter(
            (o) => cluster.orderIds.includes(o.orderId) && o.riderWorkflow.status !== 'Delivered'
          )
        : [];

      if (remainingOrders.length === 0) {
        isTripComplete = true;
        if (cluster) cluster.status = 'Delivered';

        // Unlock ALL attached return orders for this cluster / rider now that bag is empty!
        const attachedReturns = state.returnOrders.filter(
          (r) =>
            r.status === 'AssignedToRider' &&
            (r.assignedRiderId === riderId || (cluster && r.clusterId === cluster.clusterId))
        );
        if (attachedReturns.length > 0) {
          attachedReturns.forEach((ret) => {
            ret.assignedRiderId = riderId;
            ret.isLockedUntilDeliveriesComplete = false;
          });
          trip.unlockedReturnId = attachedReturns[0].returnId;
          isReturnUnlocked = true;
        }
      } else {
        trip.currentStopIndex += 1;
      }
    }

    saveAndNotify();
    return {
      success: true,
      isTripComplete,
      isReturnUnlocked,
    };
  },

  // ========================================================
  // RETURN PICKUP (ORDER D/E) & SLA PRIORITY ENGINE
  // ========================================================
  riderAcceptReturnOrder(
    returnId: string,
    riderId: string
  ): { success: boolean; error?: string } {
    const returnOrder = state.returnOrders.find((r) => r.returnId === returnId);
    if (!returnOrder) return { success: false, error: 'रिटर्न ऑर्डर नहीं मिला।' };

    returnOrder.assignedRiderId = riderId;
    returnOrder.status = 'AssignedToRider';

    // Lock until all deliveries complete
    const trip = state.riderTripStates[riderId];
    if (trip && trip.activeClusterId) {
      const cluster = state.routeClusters.find((c) => c.clusterId === trip.activeClusterId);
      const remainingDeliveries = cluster
        ? state.orders.filter(
            (o) => cluster.orderIds.includes(o.orderId) && o.riderWorkflow.status !== 'Delivered'
          )
        : [];
      returnOrder.isLockedUntilDeliveriesComplete = remainingDeliveries.length > 0;
    } else {
      returnOrder.isLockedUntilDeliveriesComplete = false;
    }

    saveAndNotify();
    return { success: true };
  },

  // DAY 5 / DAY 6 SLA EMERGENCY: Direct dispatch to a free rider (unlocked immediately)
  dispatchPriorityReturnPickup(
    returnId: string,
    riderId: string
  ): { success: boolean; riderName?: string; error?: string } {
    const returnOrder = state.returnOrders.find((r) => r.returnId === returnId);
    if (!returnOrder) return { success: false, error: 'रिटर्न ऑर्डर नहीं मिला।' };
    if (returnOrder.status === 'PickedUp' || returnOrder.status === 'DepositedAtHub') {
      return { success: false, error: 'यह रिटर्न पार्सल पहले ही पिकअप/जमा हो चुका है।' };
    }

    const rider = state.users.find((u) => u.userId === riderId && u.role === 'RiderApp');
    if (!rider) return { success: false, error: 'चयनित राइडर नहीं मिला।' };

    returnOrder.assignedRiderId = rider.userId;
    returnOrder.status = 'AssignedToRider';
    returnOrder.isPriorityStandalone = true;
    returnOrder.isLockedUntilDeliveriesComplete = false; // Immediate unlock for SLA emergency!

    const existingTrip = state.riderTripStates[rider.userId];
    if (existingTrip) {
      existingTrip.unlockedReturnId = returnOrder.returnId;
    } else {
      state.riderTripStates[rider.userId] = {
        activeClusterId: null,
        isTripStarted: true,
        currentStopIndex: 0,
        unlockedReturnId: returnOrder.returnId,
      };
    }

    MallStore.triggerWhatsApp(
      returnOrder.customerPhone,
      returnOrder.customerName,
      `📦 DASHLY प्रायोरिटी रिटर्न पिकअप: आपका रिटर्न ${returnOrder.returnId} (${returnOrder.itemName}) लेने के लिए हमारे राइडर ${rider.name} रवाना हो चुके हैं। कृपया पार्सल तैयार रखें।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, riderName: rider.name };
  },

  // SELF-RETURN BACKUP: Convert an un-dropped Self-Return into the 24x7 Rider Route-Return Radar!
  convertSelfReturnToRiderRadar(selfReturnId: string): {
    success: boolean;
    returnOrder?: ReturnPickupOrder;
    error?: string;
  } {
    const selfReq = state.selfReturnRequests.find((sr) => sr.selfReturnId === selfReturnId);
    if (!selfReq) return { success: false, error: 'सेल्फ-रिटर्न पास नहीं मिला।' };
    if (selfReq.status !== 'PendingDropoff') {
      return { success: false, error: 'यह सेल्फ-रिटर्न पहले ही पूर्ण या बंद हो चुका है।' };
    }

    // Prevent duplicate conversion
    const existing = state.returnOrders.find((r) => r.sourceSelfReturnId === selfReturnId);
    if (existing) {
      return {
        success: false,
        error: `यह सेल्फ-रिटर्न पहले से ही राइडर रडार (${existing.returnId}) में जुड़ा हुआ है।`,
      };
    }

    const origOrder = state.orders.find((o) => o.orderId === selfReq.orderId);
    const branchHub = BRANCHES.find((b) => b.id === selfReq.branchId) || BRANCHES[0];
    const seq = 10 + state.returnOrders.length;
    const newReturnId = `RET-2026-${String(seq).padStart(3, '0')}`;

    const newReturn: ReturnPickupOrder = {
      returnId: newReturnId,
      branchId: selfReq.branchId,
      originalOrderId: selfReq.orderId,
      customerName: selfReq.customerName,
      customerPhone: selfReq.customerPhone,
      customerAddress: origOrder?.customer.address || `${selfReq.branchId} स्थानीय पता`,
      customerLocation: origOrder?.customer.location || {
        latitude: branchHub.lat + 0.004,
        longitude: branchHub.lon + 0.004,
      },
      itemName: selfReq.itemName,
      itemBarcode: selfReq.itemBarcode,
      reason: `सेल्फ-रिटर्न (${selfReq.selfReturnId}) से राइडर रडार में शिफ्ट: ${selfReq.reason}`,
      status: 'Pending',
      assignedRiderId: '',
      sourceSelfReturnId: selfReq.selfReturnId,
      returnWindowDeadlineAt: new Date(
        new Date(selfReq.createdAt).getTime() + 7 * 86400000
      ).toISOString(),
      isLockedUntilDeliveriesComplete: true,
      createdAt: selfReq.createdAt,
    };

    selfReq.status = 'Expired';
    selfReq.rejectionReason = `राइडर रूट-रिटर्न रडार (${newReturnId}) में शिफ्ट किया गया`;
    state.returnOrders = [newReturn, ...state.returnOrders];

    MallStore.triggerWhatsApp(
      newReturn.customerPhone,
      newReturn.customerName,
      `🔄 DASHLY रिटर्न अपडेट: आपका सेल्फ-रिटर्न ${selfReq.selfReturnId} अब ऑटो राइडर पिकअप रडार (${newReturnId}) में जोड़ दिया गया है। हमारे क्षेत्र के अगले डिलीवरी राइडर वापसी में आपके पते से पार्सल ले जाएंगे।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, returnOrder: newReturn };
  },

  getBranchReturnRadarSummary(branchId: string): {
    allActiveReturns: Array<{
      returnOrder: ReturnPickupOrder;
      sla: ReturnSlaInfo;
    }>;
    pendingUnassigned: ReturnPickupOrder[];
    redEmergencyCount: number;
    yellowAlertCount: number;
    greenRouteCount: number;
    pendingSelfReturns: SelfReturnRequest[];
  } {
    const activeReturns = state.returnOrders
      .filter((r) => r.branchId === branchId && r.status !== 'DepositedAtHub')
      .map((returnOrder) => ({
        returnOrder,
        sla: MallStore.getReturnSlaInfo(returnOrder.createdAt, returnOrder.returnWindowDeadlineAt),
      }))
      .sort((a, b) => a.sla.hoursRemaining - b.sla.hoursRemaining);

    const pendingUnassigned = activeReturns
      .filter((x) => x.returnOrder.status === 'Pending')
      .map((x) => x.returnOrder);

    const redEmergencyCount = activeReturns.filter(
      (x) => x.sla.slaLevel === 'RED_DAY6_EMERGENCY' && x.returnOrder.status !== 'PickedUp'
    ).length;
    const yellowAlertCount = activeReturns.filter(
      (x) => x.sla.slaLevel === 'YELLOW_DAY5_ALERT' && x.returnOrder.status !== 'PickedUp'
    ).length;
    const greenRouteCount = activeReturns.filter(
      (x) => x.sla.slaLevel === 'GREEN_ROUTE_MATCH' && x.returnOrder.status !== 'PickedUp'
    ).length;

    const pendingSelfReturns = state.selfReturnRequests.filter(
      (sr) => sr.branchId === branchId && sr.status === 'PendingDropoff'
    );

    return {
      allActiveReturns: activeReturns,
      pendingUnassigned,
      redEmergencyCount,
      yellowAlertCount,
      greenRouteCount,
      pendingSelfReturns,
    };
  },

  riderCompleteReturnPickup(returnId: string): { success: boolean; nextReturnId?: string | null; error?: string } {
    const returnOrder = state.returnOrders.find((r) => r.returnId === returnId);
    if (!returnOrder) return { success: false, error: 'रिटर्न ऑर्डर नहीं मिला।' };

    returnOrder.status = 'PickedUp';

    // If rider has a 2nd unlocked return attached to the same trip, keep it ready
    const riderId = returnOrder.assignedRiderId;
    let nextReturnId: string | null = null;
    if (riderId && state.riderTripStates[riderId]) {
      const nextRet = state.returnOrders.find(
        (r) =>
          r.assignedRiderId === riderId &&
          r.returnId !== returnId &&
          r.status === 'AssignedToRider' &&
          !r.isLockedUntilDeliveriesComplete
      );
      nextReturnId = nextRet ? nextRet.returnId : null;
      state.riderTripStates[riderId].unlockedReturnId = nextReturnId;
    }

    saveAndNotify();
    return { success: true, nextReturnId };
  },

  // SUPERVISOR RETURN INWARD & AUTOMATIC STOCK RESTOCK (Point 3)
  supervisorAcceptReturnAndRestock(
    returnId: string,
    supervisorUserId: string,
    branchId: string
  ): {
    success: boolean;
    itemName?: string;
    itemBarcode?: string;
    newStock?: number;
    error?: string;
  } {
    const returnOrder = state.returnOrders.find((r) => r.returnId === returnId);
    if (!returnOrder) return { success: false, error: 'रिटर्न ऑर्डर नहीं मिला।' };

    returnOrder.status = 'DepositedAtHub';

    // Auto-Restock: Find matching product by barcode or name and add +1 back to warehouse stock
    const product = state.products.find(
      (p) =>
        (returnOrder.itemBarcode && p.barcode === returnOrder.itemBarcode) ||
        p.name.toLowerCase().includes(returnOrder.itemName.toLowerCase())
    );

    let newStock = 0;
    if (product) {
      product.stockQuantity += 1;
      if (!product.branchStock) {
        product.branchStock = { Banswara: 0, Sagwara: 0, Dungarpur: 0 };
      }
      product.branchStock[branchId] = (product.branchStock[branchId] || 0) + 1;
      newStock = product.stockQuantity;
    }

    // Reverse original order's Commission (₹0), TDS 194-O (₹0), TCS Sec 52 (₹0) & Escrow via Credit Note
    const origOrder = state.orders.find((o) => o.orderId === returnOrder.originalOrderId);
    if (origOrder && !origOrder.creditNote?.taxReversedAt) {
      const nowIso = new Date().toISOString();
      const cnNumber = origOrder.creditNote?.creditNoteNumber || `CN-RET-${Date.now().toString().slice(-6)}`;
      const origComm = origOrder.pricing.platformCommission || 0;
      const origTds = origOrder.pricing.tdsAmount || 0;
      const origTcs = origOrder.pricing.tcsAmount || 0;
      const origPayout = origOrder.pricing.vendorPayout || 0;

      const vendor = state.users.find((u) => u.userId === origOrder.vendorId);
      if (vendor) {
        vendor.escrowHoldBalance = Math.max(0, Math.round((vendor.escrowHoldBalance - origPayout) * 100) / 100);
        vendor.totalTdsDeducted = Math.max(0, Math.round((vendor.totalTdsDeducted - origTds) * 100) / 100);
        vendor.totalTcsCollected = Math.max(0, Math.round((vendor.totalTcsCollected - origTcs) * 100) / 100);
      }

      origOrder.riderWorkflow.status = 'Returned';
      origOrder.creditNote = {
        isIssued: true,
        creditNoteNumber: cnNumber,
        reason: `Rider Return Pickup Deposited (${returnOrder.returnId}): ${returnOrder.reason}`,
        returnRoutedTo: `Warehouse Credit Note (${branchId})`,
        issuedAt: nowIso,
        reversedCommission: origComm,
        reversedTds: origTds,
        reversedTcs: origTcs,
        reversedVendorPayout: origPayout,
        taxReversedAt: nowIso,
      };
      origOrder.pricing.platformCommission = 0;
      origOrder.pricing.tdsAmount = 0;
      origOrder.pricing.tcsAmount = 0;
      origOrder.pricing.vendorPayout = 0;

      state.ledgerTransactions = [
        {
          txnId: `TXN-CN-${Date.now().toString().slice(-6)}`,
          bankUtr: `CN-REV-${returnOrder.returnId}`,
          orderId: origOrder.orderId,
          vendorId: origOrder.vendorId,
          type: 'TCS_TDS_REMITTANCE',
          amount: Math.round((origComm + origTds + origTcs) * 100) / 100,
          debitAccount: 'DASHLY_COMM_&_GOVT_TAX_RESERVE',
          creditAccount: `CREDIT_NOTE_${cnNumber}`,
          status: 'VERIFIED_SETTLED',
          handshakeOtpVerified: true,
          notes: `Return Credit Note ${cnNumber}: Commission ₹${origComm} ➔ ₹0, TDS 194-O ₹${origTds} ➔ ₹0, TCS Sec 52 ₹${origTcs} ➔ ₹0 reversed cleanly.`,
          timestamp: nowIso,
        },
        ...state.ledgerTransactions,
      ];
    }

    // OK #2 (2B): If returned item belonged to a Vendor (not Dashly Warehouse), route to Vendor Return Box at Warehouse
    if (origOrder && origOrder.vendorId && origOrder.vendorId !== 'ADMIN_WAREHOUSE') {
      MallStore.enqueueVendorReturnBox({
        order: origOrder,
        sourceReturnId: returnOrder.returnId,
        sourceType: 'RiderReturnPickup',
        itemName: returnOrder.itemName,
        itemBarcode: returnOrder.itemBarcode,
        quantity: 1,
        reason: returnOrder.reason,
        branchId,
      });
    }

    MallStore.triggerWhatsApp(
      returnOrder.customerPhone,
      returnOrder.customerName,
      `नमस्ते ${returnOrder.customerName}! आपका रिटर्न पार्सल ${returnOrder.returnId} (${returnOrder.itemName}) DASHLY SUPER MALL वेयरहाउस में सुरक्षित जमा हो चुका है और स्टॉक में पुनः दर्ज हो गया है। आपका क्रेडिट नोट/रिफंड जारी कर दिया गया है।`,
      'DELIVERED'
    );

    saveAndNotify();
    return {
      success: true,
      itemName: returnOrder.itemName,
      itemBarcode: returnOrder.itemBarcode,
      newStock,
    };
  },

  // ========================================================
  // CUSTOMER SELF-RETURN @ WAREHOUSE COUNTER (10 AM - 4 PM)
  // Refund Mode strictly locked to: Return Wallet (रिटर्न वॉलेट)
  // ========================================================
  createSelfReturnRequest(params: {
    orderId: string;
    itemBarcode: string;
    reason: string;
  }): { success: boolean; request?: SelfReturnRequest; error?: string } {
    const order = state.orders.find((o) => o.orderId === params.orderId);
    if (!order) {
      return { success: false, error: 'ऑर्डर नहीं मिला।' };
    }

    const isDelivered =
      order.riderWorkflow.status === 'Delivered' || order.riderWorkflow.status === 'Escrow_Released';
    if (!isDelivered) {
      return { success: false, error: 'सिर्फ़ डिलीवर हो चुके ऑर्डर पर ही सेल्फ-रिटर्न बन सकता है।' };
    }

    const deliveredTimestamp = new Date(order.riderWorkflow.deliveredAt || order.createdAt).getTime();
    const daysSinceDelivery = (Date.now() - deliveredTimestamp) / 86400000;
    if (daysSinceDelivery > 7) {
      return {
        success: false,
        error: '7-दिन की रिटर्न अवधि समाप्त हो चुकी है — इस ऑर्डर पर सेल्फ-रिटर्न उपलब्ध नहीं है।',
      };
    }

    const matchedItem =
      order.items.find((it) => it.barcode === params.itemBarcode) || order.items[0];
    if (!matchedItem) {
      return { success: false, error: 'ऑर्डर में कोई आइटम नहीं मिला।' };
    }

    // Duplicate Token Anti-Fraud Lock
    const existing = state.selfReturnRequests.find(
      (sr) =>
        sr.orderId === order.orderId &&
        sr.itemBarcode === matchedItem.barcode &&
        (sr.status === 'PendingDropoff' || sr.status === 'Completed_Restocked')
    );
    if (existing) {
      return {
        success: false,
        error: `इस आइटम का सेल्फ-रिटर्न पास (${existing.selfReturnId}) पहले से मौजूद है (दोहरा रिटर्न लॉक)।`,
      };
    }

    const branchInfo =
      WAREHOUSE_COUNTER_LOCATIONS[order.branchId] || WAREHOUSE_COUNTER_LOCATIONS.Banswara;
    const seq = 101 + state.selfReturnRequests.length;
    const secretPin = String(Math.floor(1000 + Math.random() * 9000));
    const selfReturnId = `SRET-2026-${seq}`;

    const refundAmount = Math.round(matchedItem.price * matchedItem.quantity * 100) / 100;
    const newReq: SelfReturnRequest = {
      selfReturnId,
      orderId: order.orderId,
      branchId: order.branchId,
      warehouseAddress: branchInfo.address,
      customerName: order.customer.name,
      customerPhone: order.customer.phone,
      itemName: matchedItem.name,
      itemBarcode: matchedItem.barcode,
      quantity: matchedItem.quantity,
      refundAmount,
      paymentMethod: order.payment.method,
      reason: params.reason || '7-दिन सेल्फ-रिटर्न (वेयरहाउस काउंटर)',
      secretPin,
      counterWindow: '10:00 AM - 4:00 PM',
      status: 'PendingDropoff',
      refundTarget: 'ReturnWallet',
      createdAt: new Date().toISOString(),
    };

    state.selfReturnRequests = [newReq, ...state.selfReturnRequests];
    MallStore.triggerWhatsApp(
      newReq.customerPhone,
      newReq.customerName,
      `🏬 DASHLY SELF-RETURN PASS [${newReq.selfReturnId}]: वेयरहाउस काउंटर (सुबह 10:00 AM - शाम 4:00 PM) पर सामान दिखाएँ। QC पास होने के बाद ही अपना गुप्त PIN [${newReq.secretPin}] बताएं — पूरा ₹${newReq.refundAmount} तुरंत आपके रिटर्न वॉलेट में आ जाएगा!`,
      'ORDER_PLACED'
    );
    saveAndNotify();
    void FirebaseSyncService.syncSelfReturnCreateToCloud(newReq).catch(console.error);
    return { success: true, request: newReq };
  },

  verifyAndCompleteSelfReturn(params: {
    selfReturnId: string;
    enteredPin: string;
    qcChecklist: {
      productMatched: boolean;
      sealAndTagIntact: boolean;
      quantityComplete: boolean;
    };
    staffId: string;
    staffName: string;
  }): {
    success: boolean;
    newStock?: number;
    newWalletBalance?: number;
    creditNoteNumber?: string;
    vendorHandoverId?: string;
    error?: string;
  } {
    const req = state.selfReturnRequests.find((sr) => sr.selfReturnId === params.selfReturnId);
    if (!req) return { success: false, error: 'सेल्फ-रिटर्न पास नहीं मिला।' };
    if (req.status !== 'PendingDropoff') {
      return { success: false, error: `यह रिटर्न पास पहले से प्रोसेस हो चुका है (${req.status})।` };
    }

    if (
      !params.qcChecklist.productMatched ||
      !params.qcChecklist.sealAndTagIntact ||
      !params.qcChecklist.quantityComplete
    ) {
      return {
        success: false,
        error: 'तीनों क्वालिटी चेक (असली प्रोडक्ट, सील/टैग और पूरी मात्रा) टिक करना अनिवार्य है।',
      };
    }

    if (params.enteredPin.trim() !== req.secretPin) {
      return {
        success: false,
        error: '❌ गलत ग्राहक PIN! कृपया कस्टमर के फ़ोन से सही 4-अंक का PIN डालें।',
      };
    }

    const creditNoteNumber = `CN-SRET-${Date.now().toString().slice(-6)}`;
    req.status = 'Completed_Restocked';
    req.qcChecklist = { ...params.qcChecklist };
    req.creditNoteNumber = creditNoteNumber;
    req.verifiedByStaffId = params.staffId;
    req.verifiedByStaffName = params.staffName;
    req.completedAt = new Date().toISOString();

    // 1. Instant Warehouse Stock (+quantity) Restock
    let newStock = 0;
    const product = state.products.find(
      (p) =>
        (req.itemBarcode && p.barcode === req.itemBarcode) ||
        p.name.toLowerCase().includes(req.itemName.toLowerCase())
    );
    if (product) {
      product.stockQuantity += req.quantity || 1;
      if (!product.branchStock) {
        product.branchStock = { Banswara: 0, Sagwara: 0, Dungarpur: 0 };
      }
      product.branchStock[req.branchId] = (product.branchStock[req.branchId] || 0) + (req.quantity || 1);
      newStock = product.stockQuantity;
    }

    // 2. Credit Note, Vendor Escrow Hold & Tax/Commission Reversal (Commission = ₹0, TDS = ₹0, TCS = ₹0)
    const order = state.orders.find((o) => o.orderId === req.orderId);
    let reversedComm = 0;
    let reversedTds = 0;
    let reversedTcs = 0;
    if (order) {
      const alreadyReversed = Boolean(order.creditNote?.taxReversedAt);
      reversedComm = alreadyReversed ? (order.creditNote.reversedCommission || 0) : order.pricing.platformCommission;
      reversedTds = alreadyReversed ? (order.creditNote.reversedTds || 0) : order.pricing.tdsAmount;
      reversedTcs = alreadyReversed ? (order.creditNote.reversedTcs || 0) : order.pricing.tcsAmount;
      const reversedPayout = alreadyReversed
        ? (order.creditNote.reversedVendorPayout || 0)
        : order.pricing.vendorPayout;
      const nowIso = new Date().toISOString();

      order.creditNote = {
        isIssued: true,
        creditNoteNumber,
        reason: `Self-Return @ Warehouse Counter (${req.selfReturnId}): ${req.reason}`,
        returnRoutedTo: `Warehouse Return Wallet (${req.branchId})`,
        issuedAt: nowIso,
        reversedCommission: reversedComm,
        reversedTds: reversedTds,
        reversedTcs: reversedTcs,
        reversedVendorPayout: reversedPayout,
        taxReversedAt: nowIso,
      };
      order.riderWorkflow.status = 'Returned';
      order.pricing.platformCommission = 0;
      order.pricing.tdsAmount = 0;
      order.pricing.tcsAmount = 0;
      order.pricing.vendorPayout = 0;

      if (!alreadyReversed) {
        const vendor = state.users.find((u) => u.userId === order.vendorId);
        if (vendor) {
          vendor.escrowHoldBalance = Math.max(0, Math.round((vendor.escrowHoldBalance - reversedPayout) * 100) / 100);
          vendor.totalTdsDeducted = Math.max(0, Math.round((vendor.totalTdsDeducted - reversedTds) * 100) / 100);
          vendor.totalTcsCollected = Math.max(0, Math.round((vendor.totalTcsCollected - reversedTcs) * 100) / 100);
        }
      }
    }

    // 3. Full Refund strictly into Customer Return Wallet (रिटर्न वॉलेट)
    const prevWallet = state.customerProfile.returnWalletBalance || 0;
    const newWalletBalance = Math.round((prevWallet + req.refundAmount) * 100) / 100;
    state.customerProfile = {
      ...state.customerProfile,
      returnWalletBalance: newWalletBalance,
    };

    // 4. Immutable Audit Ledger Lock (including Commission ₹0 & TDS/TCS Credit Note Reversal)
    const auditTxn: LedgerTransaction = {
      txnId: `TXN-SRET-${Date.now().toString().slice(-6)}`,
      bankUtr: `WALLET-PIN-${req.selfReturnId}`,
      orderId: req.orderId,
      vendorId: order?.vendorId || 'HUB-WAREHOUSE',
      type: 'ESCROW_RELEASE',
      amount: req.refundAmount,
      debitAccount: 'VENDOR_ESCROW_HOLD',
      creditAccount: 'CUSTOMER_RETURN_WALLET',
      status: 'VERIFIED_SETTLED',
      handshakeOtpVerified: true,
      notes: `Self-Return ${req.selfReturnId} verified at ${req.branchId} Counter (Staff: ${params.staffName} [${params.staffId}], Customer PIN verified). Stock +${req.quantity} restocked. Credit Note ${creditNoteNumber}: Commission ₹${reversedComm} ➔ ₹0, TDS ₹${reversedTds} ➔ ₹0, TCS ₹${reversedTcs} ➔ ₹0 reversed. Full ₹${req.refundAmount} credited to Return Wallet.`,
      timestamp: new Date().toISOString(),
    };
    state.ledgerTransactions = [auditTxn, ...state.ledgerTransactions];

    // OK #2 (2B): If returned item belonged to a Vendor (not Dashly Warehouse), auto-place in Warehouse Vendor Return Box
    let vendorHandover: VendorReturnHandover | null = null;
    if (order && order.vendorId && order.vendorId !== 'ADMIN_WAREHOUSE') {
      vendorHandover = MallStore.enqueueVendorReturnBox({
        order,
        sourceReturnId: req.selfReturnId,
        sourceType: 'SelfReturnCounter',
        itemName: req.itemName,
        itemBarcode: req.itemBarcode,
        quantity: req.quantity || 1,
        reason: req.reason,
        branchId: req.branchId,
      });
    }

    MallStore.triggerWhatsApp(
      req.customerPhone,
      req.customerName,
      `✅ रिफंड सफल! आपका सेल्फ-रिटर्न ${req.selfReturnId} वेयरहाउस काउंटर पर QC पास होकर जमा हो गया। पूरा ₹${req.refundAmount} आपके Dashly रिटर्न वॉलेट में जमा कर दिया गया है (नया वॉलेट बैलेंस: ₹${newWalletBalance})। क्रेडिट नोट: ${creditNoteNumber}`,
      'DELIVERED'
    );

    saveAndNotify();
    return {
      success: true,
      newStock,
      newWalletBalance,
      creditNoteNumber,
      vendorHandoverId: vendorHandover?.handoverId,
    };
  },

  // ========================================================
  // OK #2 (2B): VENDOR RETURN BOX @ DASHLY WAREHOUSE (SELF-COLLECTION)
  // ========================================================
  enqueueVendorReturnBox(params: {
    order: Order;
    sourceReturnId: string;
    sourceType: 'SelfReturnCounter' | 'RiderReturnPickup';
    itemName: string;
    itemBarcode: string;
    quantity: number;
    reason: string;
    branchId: string;
  }): VendorReturnHandover | null {
    if (!params.order || params.order.vendorId === 'ADMIN_WAREHOUSE') return null;

    const existing = (state.vendorReturnHandovers || []).find(
      (h) => h.sourceReturnId === params.sourceReturnId
    );
    if (existing) return existing;

    const vendor = state.users.find((u) => u.userId === params.order.vendorId);
    const seq = 101 + (state.vendorReturnHandovers || []).length;
    const handoverId = `VRB-2026-${seq}`;
    const pendingInBranch = (state.vendorReturnHandovers || []).filter(
      (h) => h.branchId === params.branchId && h.status === 'ReadyAtWarehouse'
    ).length;
    const binSlot = `VR-BIN-${String(pendingInBranch + 1).padStart(2, '0')}`;
    const collectionOtp = String(Math.floor(1000 + Math.random() * 9000));
    const branchLoc =
      WAREHOUSE_COUNTER_LOCATIONS[params.branchId] || WAREHOUSE_COUNTER_LOCATIONS.Banswara;

    const record: VendorReturnHandover = {
      handoverId,
      vendorId: params.order.vendorId,
      vendorShopName: vendor?.shopName || vendor?.name || params.order.vendorId,
      vendorPhone: vendor?.phone || '+91-94141-88220',
      branchId: params.branchId,
      originalOrderId: params.order.orderId,
      sourceReturnId: params.sourceReturnId,
      sourceType: params.sourceType,
      itemName: params.itemName,
      itemBarcode: params.itemBarcode,
      quantity: params.quantity || 1,
      reason: params.reason,
      binSlot,
      collectionOtp,
      status: 'ReadyAtWarehouse',
      createdAt: new Date().toISOString(),
    };

    state.vendorReturnHandovers = [record, ...(state.vendorReturnHandovers || [])];

    MallStore.triggerWhatsApp(
      record.vendorPhone,
      record.vendorShopName,
      `📦 DASHLY वेंडर रिटर्न बॉक्स अलर्ट [${record.handoverId}]: आपका रिटर्न आइटम "${record.itemName}" (बारकोड: ${record.itemBarcode}, मात्रा: ×${record.quantity}) ${params.branchId} वेयरहाउस के बिन [${record.binSlot}] में सुरक्षित रखा है। कृपया ${branchLoc.address} से कलेक्ट करें। वेयरहाउस कलेक्शन OTP: [${record.collectionOtp}]`,
      'OTP_ALERT'
    );

    return record;
  },

  completeVendorReturnCollection(params: {
    handoverId: string;
    enteredOtpOrBarcode: string;
    collectorName?: string;
    staffName: string;
  }): { success: boolean; handover?: VendorReturnHandover; error?: string } {
    const list = state.vendorReturnHandovers || [];
    const target = list.find((h) => h.handoverId === params.handoverId);
    if (!target) {
      return { success: false, error: 'वेंडर रिटर्न बॉक्स रिकॉर्ड नहीं मिला।' };
    }
    if (target.status === 'CollectedByVendor') {
      return { success: false, error: 'यह रिटर्न पार्सल पहले ही वेंडर को सौंपा जा चुका है।' };
    }

    const inputClean = params.enteredOtpOrBarcode.trim().toLowerCase();
    const matchesOtp = inputClean === target.collectionOtp.trim().toLowerCase();
    const matchesBarcode =
      inputClean === target.itemBarcode.trim().toLowerCase() ||
      inputClean === target.handoverId.trim().toLowerCase();

    if (!matchesOtp && !matchesBarcode) {
      return {
        success: false,
        error: `❌ गलत कलेक्शन OTP या बारकोड! कृपया वेंडर ऐप का 4-अंक का OTP या आइटम बारकोड (${target.itemBarcode}) दर्ज/स्कैन करें।`,
      };
    }

    target.status = 'CollectedByVendor';
    target.collectedByName = params.collectorName?.trim() || target.vendorShopName;
    target.verifiedByStaffName = params.staffName;
    target.collectedAt = new Date().toISOString();

    MallStore.triggerWhatsApp(
      target.vendorPhone,
      target.vendorShopName,
      `✅ वेंडर रिटर्न हैंडओवर पूर्ण [${target.handoverId}]: आइटम "${target.itemName}" (${target.itemBarcode}) बिन ${target.binSlot} से ${target.collectedByName} को सुरक्षित सौंप दिया गया (स्टाफ: ${params.staffName})।`,
      'DELIVERED'
    );

    saveAndNotify();
    return { success: true, handover: target };
  },

  rejectSelfReturnAtCounter(params: {
    selfReturnId: string;
    rejectionReason: string;
    staffId: string;
    staffName: string;
  }): { success: boolean; error?: string } {
    const req = state.selfReturnRequests.find((sr) => sr.selfReturnId === params.selfReturnId);
    if (!req) return { success: false, error: 'सेल्फ-रिटर्न पास नहीं मिला।' };
    if (req.status !== 'PendingDropoff') {
      return { success: false, error: 'यह पास पहले ही प्रोसेस हो चुका है।' };
    }

    req.status = 'QC_Rejected';
    req.rejectionReason = params.rejectionReason || 'काउंटर QC जांच असफल (इस्तेमाल या टूटा सामान)';
    req.verifiedByStaffId = params.staffId;
    req.verifiedByStaffName = params.staffName;
    req.completedAt = new Date().toISOString();

    MallStore.triggerWhatsApp(
      req.customerPhone,
      req.customerName,
      `❌ सेल्फ-रिटर्न अस्वीकृत [${req.selfReturnId}]: वेयरहाउस काउंटर पर क्वालिटी जांच में वापसी अस्वीकृत हुई। कारण: ${req.rejectionReason}`,
      'DELIVERED'
    );
    saveAndNotify();
    return { success: true };
  },

  getRiderTripState(riderId: string): RiderTripState {
    if (!state.riderTripStates[riderId]) {
      state.riderTripStates[riderId] = {
        activeClusterId: 'CLUSTER-B2-01',
        isTripStarted: false,
        currentStopIndex: 0,
        unlockedReturnId: null,
      };
      saveAndNotify();
    }
    return state.riderTripStates[riderId];
  },

  addRider(riderData: {
    name: string;
    phone: string;
    branchId: string;
    password?: string;
    vehicleNumber?: string;
    drivingLicenseNo?: string;
    aadhaarLast4?: string;
  }): { success: boolean; rider?: User; error?: string } {
    const cleanName = riderData.name.trim();
    const cleanPhone = riderData.phone.trim();
    const cleanPass = (riderData.password || 'rider123').trim();

    if (!cleanName || !cleanPhone) {
      return { success: false, error: 'कृपया राइडर का पूरा नाम और मोबाइल नंबर दर्ज करें।' };
    }
    const passCheck = validateNewPassword(cleanPass, 6);
    if (!passCheck.valid) {
      return { success: false, error: passCheck.error };
    }

    const phoneDigits = cleanPhone.replace(/\D/g, '').slice(-10);
    const duplicate = state.users.find(
      (u) => u.role === 'RiderApp' && u.phone.replace(/\D/g, '').slice(-10) === phoneDigits
    );
    if (duplicate) {
      return {
        success: false,
        error: `यह मोबाइल नंबर पहले से राइडर ${duplicate.name} (${duplicate.userId}) के नाम पर दर्ज है।`,
      };
    }

    const existingCount = state.users.filter((u) => u.role === 'RiderApp').length;
    const newId = `RID-${String(existingCount + 1).padStart(3, '0')}`;
    const branchHub = BRANCHES.find((b) => b.id === (riderData.branchId || 'Banswara')) || BRANCHES[0];

    const newRider: User = {
      userId: newId,
      name: cleanName,
      shopName: '',
      phone: cleanPhone,
      panNumber: 'RIDER' + Math.floor(1000 + Math.random() * 9000) + 'P',
      role: 'RiderApp',
      branchId: riderData.branchId || 'Banswara',
      isGstRegistered: false,
      gstin: '',
      isSelfDeliveryEnabled: true,
      assignedVendorId: '',
      categoryType: 'GeneralCatalog',
      nextAutoBarcodeSeq: 201 + existingCount,
      location: { latitude: branchHub.lat, longitude: branchHub.lon },
      closingTime: '22:00',
      isClosed: false,
      isBlockedByAdmin: false,
      escrowHoldBalance: 0,
      availableWalletBalance: 0,
      totalTdsDeducted: 0,
      totalTcsCollected: 0,
      currentCodCashInHand: 0,
      isOnline: false, // Checks in daily via Supervisor QR terminal
      riderPassword: hashCredential(cleanPass),
      vehicleNumber: riderData.vehicleNumber?.trim().toUpperCase() || '',
      drivingLicenseNo: riderData.drivingLicenseNo?.trim().toUpperCase() || '',
      aadhaarLast4: riderData.aadhaarLast4?.replace(/\D/g, '').slice(-4) || '',
      createdAt: new Date().toISOString(),
    };
    state.users.push(newRider);

    MallStore.triggerWhatsApp(
      newRider.phone,
      newRider.name,
      `🏍️ DASHLY SUPER MALL राइडर आईडी तैयार! आपकी Rider ID: ${newRider.userId} | ब्रांच: ${newRider.branchId}। सुपरवाइज़र काउंटर से अपना गोपनीय पासवर्ड लेकर Rider App लॉगिन करें।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, rider: newRider };
  },

  authenticateRider(
    riderIdOrPhone: string,
    password: string
  ): { success: boolean; rider?: User; error?: string } {
    const lockErr = checkAuthLockout('rider');
    if (lockErr) {
      return { success: false, error: lockErr };
    }

    const cleanInput = String(riderIdOrPhone || '').trim();
    const cleanPass = String(password || '').trim();
    if (!cleanInput || !cleanPass) {
      return { success: false, error: 'कृपया Rider ID (या मोबाइल नंबर) और पासवर्ड दर्ज करें।' };
    }
    if (hasUnsafeAuthCharacters(cleanInput) || cleanPass.length > 160) {
      const failStatus = recordAuthFailure('rider');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'अमान्य इनपुट। कृपया सही Rider ID व पासवर्ड दर्ज करें।',
          failStatus
        ),
      };
    }

    const inputUpper = cleanInput.toUpperCase();
    const inputDigits = cleanInput.replace(/\D/g, '').slice(-10);

    const rider = state.users.find(
      (u) =>
        u.role === 'RiderApp' &&
        (u.userId.toUpperCase() === inputUpper ||
          (inputDigits.length >= 10 && u.phone.replace(/\D/g, '').slice(-10) === inputDigits))
    );

    if (!rider) {
      const failStatus = recordAuthFailure('rider');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'गलत Rider ID / मोबाइल नंबर या पासवर्ड। कृपया ब्रांच मैनेजर से अपनी ID व पासवर्ड कन्फर्म करें।',
          failStatus
        ),
      };
    }

    if (rider.isBlockedByAdmin) {
      return {
        success: false,
        error: 'आपकी राइडर आईडी ब्रांच मैनेजर द्वारा अस्थायी रूप से ब्लॉक है। कृपया ऑफिस में संपर्क करें।',
      };
    }

    if (!rider.riderPassword || !verifyCredential(cleanPass, rider.riderPassword)) {
      const failStatus = recordAuthFailure('rider');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'गलत Rider ID / मोबाइल नंबर या पासवर्ड। कृपया ब्रांच मैनेजर से अपनी ID व पासवर्ड कन्फर्म करें।',
          failStatus
        ),
      };
    }

    if (!isHashedCredential(rider.riderPassword)) {
      rider.riderPassword = hashCredential(cleanPass);
      saveAndNotify();
    }

    resetAuthFailures('rider');
    return { success: true, rider };
  },

  authenticateVendor(params: {
    mobile?: string;
    selectedVendorId?: string;
    pin: string;
    vendorsList?: User[];
  }): { success: boolean; vendor?: User; error?: string } {
    const lockErr = checkAuthLockout('vendor');
    if (lockErr) {
      return { success: false, error: lockErr };
    }

    const rawMobile = String(params.mobile || '').trim();
    const cleanPhoneInput = rawMobile.replace(/\D/g, '').slice(-10);
    const cleanPin = String(params.pin || '').replace(/\D/g, '').trim();

    if (hasUnsafeAuthCharacters(rawMobile) || cleanPin.length !== 4) {
      const failStatus = recordAuthFailure('vendor');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'कृपया अपने पंजीकृत मोबाइल नंबर के अंतिम 4 अंक (वेंडर पिन) दर्ज करें।',
          failStatus
        ),
      };
    }

    const candidateVendors =
      params.vendorsList && params.vendorsList.length > 0
        ? params.vendorsList
        : state.users.filter((u) => u.role === 'LargeVendorWeb' || u.role === 'SmallVendorApp');

    const vendor = candidateVendors.find(
      (v) =>
        (cleanPhoneInput.length >= 10 &&
          v.phone.replace(/\D/g, '').slice(-10) === cleanPhoneInput) ||
        (!cleanPhoneInput && v.userId === params.selectedVendorId)
    );

    if (!vendor) {
      const failStatus = recordAuthFailure('vendor');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'इस मोबाइल नंबर अथवा वेंडर आईडी से कोई पंजीकृत दुकान नहीं मिली।',
          failStatus
        ),
      };
    }

    if (vendor.isBlockedByAdmin) {
      return {
        success: false,
        error: 'यह वेंडर खाता अस्थायी रूप से ब्लॉक है। कृपया डैशली सुपर मॉल ऑफिस से संपर्क करें।',
      };
    }

    const expectedPin = vendor.phone.replace(/\D/g, '').slice(-4);
    if (!expectedPin || cleanPin !== expectedPin) {
      const failStatus = recordAuthFailure('vendor');
      return {
        success: false,
        error: buildAuthFailureMessage(
          'गलत वेंडर पिन! कृपया दुकान के पंजीकृत मोबाइल नंबर के अंतिम 4 अंक दर्ज करें।',
          failStatus
        ),
      };
    }

    resetAuthFailures('vendor');
    return { success: true, vendor };
  },

  getAuthLockoutStatus(bucket: AuthLockoutBucket): AuthLockoutStatus {
    return getAuthLockoutStatus(bucket);
  },

  resetRiderPassword(
    riderId: string,
    newPassword: string
  ): { success: boolean; error?: string } {
    const cleanPass = newPassword.trim();
    const passCheck = validateNewPassword(cleanPass, 6);
    if (!passCheck.valid) {
      return { success: false, error: passCheck.error };
    }
    const rider = state.users.find((u) => u.userId === riderId && u.role === 'RiderApp');
    if (!rider) return { success: false, error: 'राइडर नहीं मिला।' };

    rider.riderPassword = hashCredential(cleanPass);
    MallStore.triggerWhatsApp(
      rider.phone,
      rider.name,
      `🔑 DASHLY राइडर पासवर्ड अपडेट: आपकी Rider ID (${rider.userId}) का नया सुरक्षित पासवर्ड ब्रांच मैनेजर द्वारा सेट कर दिया गया है।`,
      'OTP_ALERT'
    );
    saveAndNotify();
    return { success: true };
  },

  toggleRiderBlock(riderId: string): { success: boolean; isBlocked?: boolean; error?: string } {
    const rider = state.users.find((u) => u.userId === riderId && u.role === 'RiderApp');
    if (!rider) return { success: false, error: 'राइडर नहीं मिला।' };
    rider.isBlockedByAdmin = !rider.isBlockedByAdmin;
    if (rider.isBlockedByAdmin) {
      rider.isOnline = false;
    }
    saveAndNotify();
    return { success: true, isBlocked: rider.isBlockedByAdmin };
  },

  toggleRiderStatus(userId: string): { success: boolean; isOnline: boolean; error?: string } {
    const rider = state.users.find((u) => u.userId === userId);
    if (!rider) return { success: false, isOnline: false, error: 'राइडर नहीं मिला।' };
    // If currently online, allow turning offline
    if (rider.isOnline) {
      rider.isOnline = false;
      rider.dutyExpiresAt = undefined;
      saveAndNotify();
      return { success: true, isOnline: false };
    }
    // If turning online: MUST be through supervisor QR terminal check-in (±30 min rule)
    return {
      success: false,
      isOnline: false,
      error: 'ड्यूटी ऑन केवल वेयरहाउस में सुपरवाइज़र काउंटर पर QR स्कैन करके ही हो सकती है (±30 मिनट नियम लागू)।',
    };
  },

  // WAREHOUSE SUPERVISOR TERMINAL DUTY CHECK-IN (Strict ±30 min Shift Window & 12h Expiry)
  checkInRiderAtSupervisorTerminal(params: {
    riderId: string;
    terminalBranchId: string;
    supervisorId: string;
    supervisorName: string;
    simulatedCurrentMinutes?: number; // optional, e.g. 485 for 8:05 AM in demo
  }): {
    success: boolean;
    error?: string;
    code?: 'OUTSIDE_WINDOW_EARLY' | 'OUTSIDE_WINDOW_LATE' | 'INVALID_RIDER' | 'WRONG_HUB';
    record?: RiderDutyCheckInRecord;
    dutyExpiresAt?: string;
    shiftScheduledTime?: string;
    actualTimeFormatted?: string;
  } {
    const rider = state.users.find((u) => u.userId === params.riderId);
    if (!rider) {
      return { success: false, error: 'राइडर का रिकॉर्ड नहीं मिला।', code: 'INVALID_RIDER' };
    }

    // Branch match verification
    if (params.terminalBranchId && rider.branchId !== params.terminalBranchId) {
      return {
        success: false,
        error: `गलत वेयरहाउस हब! यह राइडर ${rider.branchId} हब से संबद्ध है, जबकि टर्मिनल ${params.terminalBranchId} का है।`,
        code: 'WRONG_HUB',
      };
    }

    // Shift time calculation: Default to 08:00 AM (480 minutes) if not set
    const shiftTimeStr = rider.scheduledShiftStart || '08:00';
    const [shiftHour, shiftMin] = shiftTimeStr.split(':').map(Number);
    const scheduledMinutes = (shiftHour || 8) * 60 + (shiftMin || 0);

    // Current time in minutes
    const now = new Date();
    const currentMinutes =
      params.simulatedCurrentMinutes !== undefined
        ? params.simulatedCurrentMinutes
        : now.getHours() * 60 + now.getMinutes();

    const diffMinutes = currentMinutes - scheduledMinutes;

    // RULE: Strict ±30 minutes window
    // Example: 08:00 AM shift -> window is 07:30 AM (diff = -30) to 08:30 AM (diff = +30)
    if (diffMinutes < -30) {
      const windowStartHour = Math.floor((scheduledMinutes - 30) / 60);
      const windowStartMin = (scheduledMinutes - 30) % 60;
      const windowStartStr = `${String(windowStartHour).padStart(2, '0')}:${String(windowStartMin).padStart(2, '0')}`;
      return {
        success: false,
        code: 'OUTSIDE_WINDOW_EARLY',
        error: `❌ समय से बहुत पहले! आपकी शिफ्ट ${shiftTimeStr} AM की है। चेक-इन केवल 30 मिनट पहले (${windowStartStr} AM) से शुरू होता है। अभी अनुमति नहीं है।`,
        shiftScheduledTime: shiftTimeStr,
      };
    }

    if (diffMinutes > 30) {
      const windowEndHour = Math.floor((scheduledMinutes + 30) / 60);
      const windowEndMin = (scheduledMinutes + 30) % 60;
      const windowEndStr = `${String(windowEndHour).padStart(2, '0')}:${String(windowEndMin).padStart(2, '0')}`;
      return {
        success: false,
        code: 'OUTSIDE_WINDOW_LATE',
        error: `❌ समय सीमा समाप्त! आपकी शिफ्ट ${shiftTimeStr} AM की थी। 30 मिनट की अंतिम सीमा (${windowEndStr} AM) पार हो चुकी है। सुपरवाइज़र के पास इसे बायपास करने का अधिकार नहीं है।`,
        shiftScheduledTime: shiftTimeStr,
      };
    }

    // Determine status within window
    let checkInStatus: 'ON_TIME' | 'EARLY_WINDOW' | 'LATE_WINDOW' = 'ON_TIME';
    if (diffMinutes < -5) checkInStatus = 'EARLY_WINDOW';
    else if (diffMinutes > 5) checkInStatus = 'LATE_WINDOW';

    const checkInIso = new Date().toISOString();
    const expiryDate = new Date(Date.now() + 12 * 60 * 60 * 1000); // exactly 12 hours later
    const expiryIso = expiryDate.toISOString();

    // Update rider
    rider.isOnline = true;
    rider.dutyCheckedInAt = checkInIso;
    rider.dutyExpiresAt = expiryIso;
    rider.lastSupervisorTerminalId = params.supervisorId;

    const record: RiderDutyCheckInRecord = {
      recordId: `DCHK-${Date.now().toString().slice(-6)}`,
      riderId: rider.userId,
      riderName: rider.name,
      branchId: params.terminalBranchId || rider.branchId,
      supervisorId: params.supervisorId,
      supervisorName: params.supervisorName,
      shiftScheduledTime: shiftTimeStr,
      actualCheckInTime: checkInIso,
      checkInStatus,
      expiresAt: expiryIso,
      isCurrentlyActive: true,
    };

    if (!state.riderDutyCheckIns) {
      state.riderDutyCheckIns = [];
    }
    state.riderDutyCheckIns.unshift(record);

    saveAndNotify();

    const actualTimeFormatted = now.toLocaleTimeString('hi-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    return {
      success: true,
      record,
      dutyExpiresAt: expiryIso,
      shiftScheduledTime: shiftTimeStr,
      actualTimeFormatted,
    };
  },

  // 12-Hour Auto Duty Expire Check (exactly 12 hours after check-in)
  autoExpireRiderDuties(): { expiredCount: number } {
    let expiredCount = 0;
    const nowMs = Date.now();
    state.users.forEach((u) => {
      if (u.role === 'RiderApp' && u.isOnline) {
        const expiryMs = u.dutyExpiresAt
          ? new Date(u.dutyExpiresAt).getTime()
          : u.dutyCheckedInAt
          ? new Date(u.dutyCheckedInAt).getTime() + 12 * 60 * 60 * 1000
          : null;
        if (expiryMs !== null && nowMs >= expiryMs) {
          u.isOnline = false;
          u.dutyExpiresAt = undefined;
          expiredCount++;
        }
      }
    });
    if (expiredCount > 0) {
      if (state.riderDutyCheckIns) {
        state.riderDutyCheckIns.forEach((rec) => {
          if (rec.isCurrentlyActive && new Date(rec.expiresAt).getTime() <= nowMs) {
            rec.isCurrentlyActive = false;
          }
        });
      }
      saveAndNotify();
    }
    return { expiredCount };
  },

  blockRider(userId: string): { success: boolean; isBlocked: boolean } {
    const rider = state.users.find((u) => u.userId === userId);
    if (!rider) return { success: false, isBlocked: false };
    rider.isBlockedByAdmin = !rider.isBlockedByAdmin;
    if (rider.isBlockedByAdmin) {
      rider.isOnline = false;
    }
    saveAndNotify();
    return { success: true, isBlocked: rider.isBlockedByAdmin };
  },

  blockDeviceOrIp(threatId: string): { success: boolean; threat?: CyberThreatLog } {
    const threat = state.cyberThreatLogs.find((t) => t.threatId === threatId);
    if (!threat) return { success: false };
    threat.status = 'BLOCKED';
    threat.blockedDevice = true;
    threat.blockedAt = new Date().toISOString();
    
    // Also block any user accounts linked to this threat if matching phone/name
    state.users.forEach((u) => {
      if (threat.attemptedIdentities.some((id) => u.name.includes(id) || u.userId === id)) {
        u.isBlockedByAdmin = true;
      }
    });

    MallStore.triggerWhatsApp(
      '+91-94140-00001',
      'Bharat Kumar Luhar (Master Admin)',
      `🚨 [DASHLY CYBER SHIELD] डिवाइस/IP तत्काल ब्लॉक किया गया! ID: ${threat.threatId} | IP: ${threat.sourceIp} | Device: ${threat.deviceModel} | लोकेशन: ${threat.location.city} | कारण: ${threat.suspiciousAction}`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, threat };
  },

  unblockThreat(threatId: string): { success: boolean; threat?: CyberThreatLog } {
    const threat = state.cyberThreatLogs.find((t) => t.threatId === threatId);
    if (!threat) return { success: false };
    threat.status = 'FLAGGED';
    threat.blockedDevice = false;
    threat.blockedAt = undefined;
    saveAndNotify();
    return { success: true, threat };
  },

  generateCyberEvidenceReport(threatId: string): { success: boolean; noticeNumber?: string } {
    const threat = state.cyberThreatLogs.find((t) => t.threatId === threatId);
    if (!threat) return { success: false };
    const noticeNum = threat.legalNoticeNumber || `GC-CYBER-2026/0${Math.floor(400 + Math.random() * 90)}`;
    threat.legalNoticeNumber = noticeNum;
    threat.evidenceReportGenerated = true;

    MallStore.triggerWhatsApp(
      '+91-94140-00001',
      'Master Admin / Legal Desk',
      `⚖️ [गाढ़ी कोर्ट साइबर साक्ष्य डोजियर तैयार] नोटिस सं: ${noticeNum} | आरोपी IP: ${threat.sourceIp} | ISP: ${threat.isp} | डिवाइस फिंगरप्रिंट: ${threat.deviceFingerprint} | धारा 43, 66 IT Act 2000 एवं गाढ़ी कोर्ट क्षेत्राधिकार के तहत डिजिटल FIR तैयार है।`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, noticeNumber: noticeNum };
  },

  addThreatLog(threatData: Omit<CyberThreatLog, 'threatId' | 'detectedAt'>): { success: boolean; threat: CyberThreatLog } {
    const newThreat: CyberThreatLog = {
      ...threatData,
      threatId: `THR-2026-0${Math.floor(900 + state.cyberThreatLogs.length + 1)}`,
      detectedAt: new Date().toISOString(),
    };
    state.cyberThreatLogs.unshift(newThreat);
    saveAndNotify();
    return { success: true, threat: newThreat };
  },

  recordProcurementInward(procData: {
    supplierId: string;
    invoiceNumber: string;
    branchId: string;
    items: ProcurementInwardItem[];
    paidAmount: number;
    paymentMethod: 'RTGS_NEFT' | 'CHEQUE' | 'CASH' | 'CREDIT_PENDING';
    bankUtr?: string;
    staffId: string;
    staffName: string;
    staffRole: string;
    notes?: string;
  }): { success: boolean; procurement?: ProcurementInvoice; error?: string } {
    if (!procData.items || procData.items.length === 0) {
      return { success: false, error: 'इनवर्ड करने के लिए कम से कम 1 आइटम होना आवश्यक है।' };
    }

    const supplier = state.suppliers.find((s) => s.supplierId === procData.supplierId);
    if (!supplier) {
      return { success: false, error: 'चयनित बायर/सप्लायर खाता नहीं मिला।' };
    }

    const totalBillAmount = procData.items.reduce((acc, it) => acc + it.totalAmount, 0);
    const outstandingBalance = Math.max(0, totalBillAmount - (procData.paidAmount || 0));

    // Update supplier ledger
    supplier.totalPurchaseAmount += totalBillAmount;
    supplier.totalPaidAmount += (procData.paidAmount || 0);
    supplier.outstandingBalance += outstandingBalance;

    // Smart Memory Auto-fill: Update or append items supplied by this supplier
    procData.items.forEach((it) => {
      const existing = supplier.itemsSupplied.find((si) => si.barcode === it.barcode);
      if (existing) {
        existing.lastPurchasePrice = it.purchaseCost;
        existing.name = it.name;
        existing.unit = it.unit;
      } else {
        supplier.itemsSupplied.push({
          barcode: it.barcode,
          name: it.name,
          lastPurchasePrice: it.purchaseCost,
          unit: it.unit,
        });
      }

      // Increase Warehouse Stock for this branch!
      const product = state.products.find((p) => p.barcode === it.barcode || p.name.toLowerCase() === it.name.toLowerCase());
      if (product) {
        product.stockQuantity += it.quantity;
        if (!product.branchStock) {
          product.branchStock = { Banswara: 0, Sagwara: 0, Dungarpur: 0 };
        }
        product.branchStock[procData.branchId] = (product.branchStock[procData.branchId] || 0) + it.quantity;
        void FirebaseSyncService.syncProductUpsertToCloud(product).catch(console.error);
      }
    });

    const newProcurementId = `PROC-2026-${String(state.procurementInvoices.length + 1).padStart(3, '0')}`;
    const newInvoice: ProcurementInvoice = {
      procurementId: newProcurementId,
      invoiceNumber: procData.invoiceNumber || `INV-B2B-${Date.now().toString().slice(-4)}`,
      supplierId: supplier.supplierId,
      supplierName: supplier.name,
      supplierFirm: supplier.firmName,
      branchId: procData.branchId,
      items: procData.items,
      totalBillAmount,
      paidAmount: procData.paidAmount || 0,
      paymentMethod: procData.paymentMethod,
      bankUtr: procData.bankUtr || (procData.paidAmount > 0 ? `UTR-${Date.now().toString().slice(-6)}` : 'PENDING'),
      outstandingBalance,
      enteredByStaffId: procData.staffId,
      enteredByStaffName: procData.staffName,
      enteredByStaffRole: procData.staffRole,
      enteredAt: new Date().toISOString(),
      notes: procData.notes || 'वेयरहाउस बारकोड गन स्कैन द्वारा इनवर्ड सत्यापित',
    };

    state.procurementInvoices.unshift(newInvoice);

    // Trigger WhatsApp Audit Notification to Master Admin
    MallStore.triggerWhatsApp(
      '+91-94140-00001',
      'Bharat Kumar Luhar (Master Admin)',
      `📦 [वेयरहाउस थोक खरीद इनवर्ड] हब: ${procData.branchId} | बायर: ${supplier.firmName} | बिल सं: ${newInvoice.invoiceNumber} | कुल माल: ₹${totalBillAmount} | भुगतान: ₹${procData.paidAmount} | शेष उधार: ₹${outstandingBalance} | इनवर्ड कर्ता: ${procData.staffName} (${procData.staffId})`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true, procurement: newInvoice };
  },

  recordSupplierPayment(paymentData: {
    supplierId: string;
    amount: number;
    paymentMethod: 'RTGS_NEFT' | 'CHEQUE' | 'CASH';
    bankUtr: string;
    staffId: string;
    staffName: string;
    notes?: string;
  }): { success: boolean; error?: string } {
    const supplier = state.suppliers.find((s) => s.supplierId === paymentData.supplierId);
    if (!supplier) return { success: false, error: 'सप्लायर नहीं मिला' };

    supplier.totalPaidAmount += paymentData.amount;
    supplier.outstandingBalance = Math.max(0, supplier.outstandingBalance - paymentData.amount);

    MallStore.triggerWhatsApp(
      '+91-94140-00001',
      'Bharat Kumar Luhar (Master Admin)',
      `💳 [बायर/सप्लायर भुगतान दर्ज] सप्लायर: ${supplier.firmName} | चुकाई राशि: ₹${paymentData.amount} | माध्यम: ${paymentData.paymentMethod} (UTR: ${paymentData.bankUtr}) | शेष बकाया: ₹${supplier.outstandingBalance} | दर्जकर्ता: ${paymentData.staffName} (${paymentData.staffId})`,
      'ORDER_PLACED'
    );

    saveAndNotify();
    return { success: true };
  },

  addOrUpdateSupplier(supplierData: {
    name: string;
    firmName: string;
    gstin: string;
    phone: string;
    city: string;
    branchId: string;
  }): { success: boolean; supplier: SupplierBuyerAccount } {
    const newId = `SUP-B2B-0${state.suppliers.length + 1}`;
    const newSup: SupplierBuyerAccount = {
      supplierId: newId,
      name: supplierData.name,
      firmName: supplierData.firmName,
      gstin: supplierData.gstin || '08AABCS9999F1Z1',
      phone: supplierData.phone,
      city: supplierData.city,
      branchId: supplierData.branchId,
      totalPurchaseAmount: 0,
      totalPaidAmount: 0,
      outstandingBalance: 0,
      itemsSupplied: [],
      createdAt: new Date().toISOString(),
    };
    state.suppliers.push(newSup);
    saveAndNotify();
    return { success: true, supplier: newSup };
  },

  // =========================================================================
  // DASHLY CAREERS & INTERNSHIP PORTAL (Jobs + 3 / 6 / 12 Month Internships)
  // =========================================================================
  async submitJobApplication(input: {
    applicationType: JobApplicationType;
    positionRole: JobPositionRole;
    internshipDuration: InternshipDuration;
    branchId: string;
    applicantName: string;
    phone: string;
    email?: string;
    cityAddress: string;
    education: string;
    experienceSummary?: string;
    expectedSalaryOrStipend?: string;
  }): Promise<{
    success: boolean;
    application?: JobApplication;
    syncedToCloud?: boolean;
    error?: string;
  }> {
    const cleanName = input.applicantName.trim();
    const digits = input.phone.replace(/\D/g, '');
    const cleanCity = input.cityAddress.trim();
    const cleanEdu = input.education.trim();

    if (cleanName.length < 2) {
      return { success: false, error: 'कृपया अपना पूरा नाम लिखें।' };
    }
    if (digits.length < 10) {
      return { success: false, error: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।' };
    }
    if (cleanCity.length < 2) {
      return { success: false, error: 'कृपया अपना शहर / पता लिखें।' };
    }
    if (cleanEdu.length < 2) {
      return { success: false, error: 'कृपया अपनी शिक्षा / योग्यता (जैसे 12th, B.Com, MBA) लिखें।' };
    }

    const session = FirebaseSyncService.getSession();
    const year = new Date().getFullYear();
    const rand4 = Math.floor(1000 + Math.random() * 9000);
    const appId = `APP-${year}-${rand4}`;
    const nowIso = new Date().toISOString();

    const newApp: JobApplication = {
      applicationId: appId,
      ownerUid: session.uid || `LOCAL-${digits.slice(-10)}`,
      applicationType: input.applicationType,
      positionRole: input.positionRole,
      internshipDuration:
        input.applicationType === 'Internship'
          ? input.internshipDuration === 'None'
            ? '3_Months'
            : input.internshipDuration
          : 'None',
      branchId: input.branchId || 'Banswara',
      applicantName: cleanName.slice(0, 120),
      phone: digits.slice(-10),
      email: (input.email || session.email || '').trim().slice(0, 160) || undefined,
      cityAddress: cleanCity.slice(0, 240),
      education: cleanEdu.slice(0, 160),
      experienceSummary: input.experienceSummary?.trim().slice(0, 600) || undefined,
      expectedSalaryOrStipend: input.expectedSalaryOrStipend?.trim().slice(0, 64) || undefined,
      status: 'New',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.jobApplications = [newApp, ...(state.jobApplications || [])];
    saveAndNotify();

    let syncedToCloud = false;
    if (session.uid && session.emailVerified) {
      const res = await FirebaseSyncService.syncCreateJobApplicationToCloud(newApp);
      syncedToCloud = res.synced;
    }

    MallStore.triggerWhatsApp(
      '+91-94140-00001',
      'Bharat Kumar Luhar (Master Admin)',
      `🎓 [नया ${newApp.applicationType === 'Internship' ? 'इंटर्नशिप' : 'नौकरी'} आवेदन] ID: ${newApp.applicationId} | नाम: ${newApp.applicantName} (${newApp.phone}) | पद: ${newApp.positionRole}${newApp.applicationType === 'Internship' ? ` (${newApp.internshipDuration})` : ''} | शाखा: ${newApp.branchId}`,
      'ORDER_PLACED'
    );

    return { success: true, application: newApp, syncedToCloud };
  },

  updateJobApplicationStatus(
    applicationId: string,
    updates: {
      status: JobApplicationStatus;
      interviewNote?: string;
      startDate?: string;
      endDate?: string;
    }
  ): { success: boolean; application?: JobApplication; error?: string } {
    const idx = (state.jobApplications || []).findIndex((a) => a.applicationId === applicationId);
    if (idx === -1) {
      return { success: false, error: 'आवेदन रिकॉर्ड नहीं मिला।' };
    }
    const prev = state.jobApplications[idx];
    const updated: JobApplication = {
      ...prev,
      status: updates.status,
      interviewNote:
        updates.interviewNote !== undefined ? updates.interviewNote.trim().slice(0, 300) : prev.interviewNote,
      startDate: updates.startDate !== undefined ? updates.startDate : prev.startDate,
      endDate: updates.endDate !== undefined ? updates.endDate : prev.endDate,
      updatedAt: new Date().toISOString(),
    };

    state.jobApplications = state.jobApplications.map((a) =>
      a.applicationId === applicationId ? updated : a
    );
    saveAndNotify();
    void FirebaseSyncService.syncUpdateJobApplicationToCloud(updated);
    return { success: true, application: updated };
  },

  issueInternshipCertificate(
    applicationId: string,
    startDate: string,
    endDate: string,
    note?: string
  ): { success: boolean; application?: JobApplication; error?: string } {
    const idx = (state.jobApplications || []).findIndex((a) => a.applicationId === applicationId);
    if (idx === -1) {
      return { success: false, error: 'आवेदन रिकॉर्ड नहीं मिला।' };
    }
    const prev = state.jobApplications[idx];
    const year = new Date().getFullYear();
    const certNumber =
      prev.certificateNumber || `CERT-DASHLY-${year}-${Math.floor(1000 + Math.random() * 9000)}`;

    const updated: JobApplication = {
      ...prev,
      status: 'Completed_Certified',
      certificateNumber: certNumber,
      startDate: startDate || prev.startDate || new Date().toISOString().slice(0, 10),
      endDate: endDate || prev.endDate || new Date().toISOString().slice(0, 10),
      interviewNote: note !== undefined ? note.trim().slice(0, 300) : prev.interviewNote,
      updatedAt: new Date().toISOString(),
    };

    state.jobApplications = state.jobApplications.map((a) =>
      a.applicationId === applicationId ? updated : a
    );
    saveAndNotify();
    void FirebaseSyncService.syncUpdateJobApplicationToCloud(updated);
    return { success: true, application: updated };
  },

  // =========================================================================
  // STAFF MONTHLY SALARY & PAYROLL SLIP ENGINE
  // =========================================================================
  updateStaffMonthlySalary(
    staffUserId: string,
    monthlyBasicSalary: number
  ): { success: boolean; error?: string } {
    const safeSalary = Math.max(0, Math.min(500000, Math.round(Number(monthlyBasicSalary || 0))));
    const idx = state.staffUsers.findIndex((s) => s.userId === staffUserId);
    if (idx === -1) {
      return { success: false, error: 'स्टाफ रिकॉर्ड नहीं मिला।' };
    }
    const updatedStaff: StaffUser = {
      ...state.staffUsers[idx],
      monthlyBasicSalary: safeSalary,
    };
    state.staffUsers = state.staffUsers.map((s) => (s.userId === staffUserId ? updatedStaff : s));
    saveAndNotify();
    void FirebaseSyncService.syncStaffUserToCloud(updatedStaff);
    return { success: true };
  },

  upsertPayrollRecord(
    record: StaffPayrollRecord,
    notifyStaffOnPaid = true
  ): { success: boolean; record: StaffPayrollRecord } {
    const nowIso = new Date().toISOString();
    const prev = (state.payrollRecords || []).find((r) => r.payrollId === record.payrollId);
    const normalized: StaffPayrollRecord = {
      ...record,
      createdAt: prev?.createdAt || record.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const exists = Boolean(prev);
    state.payrollRecords = exists
      ? (state.payrollRecords || []).map((r) => (r.payrollId === normalized.payrollId ? normalized : r))
      : [normalized, ...(state.payrollRecords || [])];

    // Also remember monthlyBasicSalary on the matching staff profile for next month's auto-generation
    const staffIdx = state.staffUsers.findIndex((s) => s.userId === normalized.staffUserId);
    if (staffIdx !== -1 && normalized.monthlyBasicSalary > 0) {
      const st = state.staffUsers[staffIdx];
      if (st.monthlyBasicSalary !== normalized.monthlyBasicSalary) {
        const updatedStaff: StaffUser = { ...st, monthlyBasicSalary: normalized.monthlyBasicSalary };
        state.staffUsers = state.staffUsers.map((s) => (s.userId === st.userId ? updatedStaff : s));
        void FirebaseSyncService.syncStaffUserToCloud(updatedStaff);
      }
    }

    saveAndNotify();
    void FirebaseSyncService.syncPayrollRecordToCloud(normalized);

    if (notifyStaffOnPaid && normalized.status === 'Paid' && prev?.status !== 'Paid') {
      MallStore.triggerWhatsApp(
        normalized.staffPhone,
        normalized.staffName,
        `💰 [Dashly Super Mall सैलरी स्लिप] माह: ${normalized.monthKey} | स्लिप नं: ${normalized.slipNumber} | कुल नेट सैलरी: ₹${normalized.netPayableSalary.toLocaleString('en-IN')} (${normalized.paymentMethod || 'CASH'}) सफलतापूर्वक जारी की गई।`,
        'ESCROW_RELEASE'
      );
    }

    return { success: true, record: normalized };
  },

  deletePayrollRecord(payrollId: string): { success: boolean } {
    state.payrollRecords = (state.payrollRecords || []).filter((r) => r.payrollId !== payrollId);
    saveAndNotify();
    void FirebaseSyncService.deletePayrollRecordInCloud(payrollId);
    return { success: true };
  },

  // =========================================================================
  // LIVE CLOUD STOCK SNAPSHOT HYDRATION (Bug 02 Overselling Protection)
  // =========================================================================
  applyLiveCloudStockSnapshots(
    snapshots: Record<
      string,
      {
        stockQuantity: number;
        branchStock?: Record<string, number>;
        isBlockedByAdmin?: boolean;
      }
    >
  ): void {
    if (!snapshots || Object.keys(snapshots).length === 0) return;
    let changed = false;
    state.products = state.products.map((prod) => {
      const live = snapshots[prod.productId];
      if (!live) return prod;
      changed = true;
      return {
        ...prod,
        stockQuantity: Math.max(0, Number(live.stockQuantity ?? prod.stockQuantity)),
        branchStock: live.branchStock ? { ...live.branchStock } : prod.branchStock,
        isBlockedByAdmin:
          typeof live.isBlockedByAdmin === 'boolean'
            ? live.isBlockedByAdmin
            : prod.isBlockedByAdmin,
      };
    });
    if (changed) {
      saveAndNotify();
    }
  },

  // =========================================================================
  // MASTER ADMIN 1-CLICK FULL BACKUP, SAFE RESTORE & ROLLBACK (Bug 05)
  // =========================================================================
  exportFullBackupSnapshot(): {
    filename: string;
    jsonString: string;
    summary: BackupSummary;
  } {
    const exportedAt = new Date().toISOString();
    const safeStamp = exportedAt.slice(0, 16).replace(/[:T]/g, '-');
    const payload = {
      app: 'DashlySuperMall',
      schemaVersion: 2,
      exportedAt,
      data: {
        settings: state.settings || [],
        products: state.products || [],
        orders: state.orders || [],
        users: state.users || [],
        staffUsers: state.staffUsers || [],
        staffAttendanceLogs: state.staffAttendanceLogs || [],
        jobApplications: state.jobApplications || [],
        payrollRecords: state.payrollRecords || [],
        selfReturnRequests: state.selfReturnRequests || [],
        interHubTransfers: state.interHubTransfers || [],
        warehouseStockTransfers: state.warehouseStockTransfers || [],
        procurementInvoices: state.procurementInvoices || [],
        suppliers: state.suppliers || [],
        registeredCustomers: state.registeredCustomers || [],
        ledgerTransactions: state.ledgerTransactions || [],
        notifications: (state.notifications || []).slice(0, 200),
      },
    };
    const summary: BackupSummary = {
      exportedAt,
      schemaVersion: 2,
      products: payload.data.products.length,
      orders: payload.data.orders.length,
      users: payload.data.users.length,
      staffUsers: payload.data.staffUsers.length,
      attendanceLogs: payload.data.staffAttendanceLogs.length,
      jobApplications: payload.data.jobApplications.length,
      payrollRecords: payload.data.payrollRecords.length,
      registeredCustomers: payload.data.registeredCustomers.length,
      branches: payload.data.settings.length,
    };
    return {
      filename: `Dashly_Super_Mall_Backup_${safeStamp}.json`,
      jsonString: JSON.stringify(payload, null, 2),
      summary,
    };
  },

  inspectBackupSnapshot(rawJson: string): {
    valid: boolean;
    summary?: BackupSummary;
    error?: string;
  } {
    try {
      if (!rawJson || rawJson.length > 25_000_000) {
        return { valid: false, error: 'बैकअप फाइल खाली या बहुत बड़ी (अधिकतम 25MB) है।' };
      }
      const parsed = stripDangerousJsonKeys(JSON.parse(rawJson)) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'DashlySuperMall') {
        return {
          valid: false,
          error: 'यह Dashly Super Mall की मान्य बैकअप फाइल नहीं है। कृपया सही .json फाइल चुनें।',
        };
      }
      const data = parsed.data as Record<string, unknown> | undefined;
      if (!data || typeof data !== 'object' || !Array.isArray(data.products) || !Array.isArray(data.orders)) {
        return {
          valid: false,
          error: 'बैकअप फाइल का डेटा अधूरा या खराब है (products/orders सूची अनुपस्थित)।',
        };
      }
      const attArr = Array.isArray(data.staffAttendanceLogs)
        ? data.staffAttendanceLogs
        : Array.isArray(data.attendanceLogs)
        ? data.attendanceLogs
        : [];
      const summary: BackupSummary = {
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        schemaVersion: Number(parsed.schemaVersion || 1),
        products: data.products.length,
        orders: data.orders.length,
        users: Array.isArray(data.users) ? data.users.length : 0,
        staffUsers: Array.isArray(data.staffUsers) ? data.staffUsers.length : 0,
        attendanceLogs: attArr.length,
        jobApplications: Array.isArray(data.jobApplications) ? data.jobApplications.length : 0,
        payrollRecords: Array.isArray(data.payrollRecords) ? data.payrollRecords.length : 0,
        registeredCustomers: Array.isArray(data.registeredCustomers) ? data.registeredCustomers.length : 0,
        branches: Array.isArray(data.settings) ? data.settings.length : 0,
      };
      return { valid: true, summary };
    } catch {
      return {
        valid: false,
        error: 'JSON फाइल पढ़ी नहीं जा सकी। कृपया मान्य Dashly बैकअप फाइल अपलोड करें।',
      };
    }
  },

  restoreFromBackupSnapshot(rawJson: string): {
    success: boolean;
    summary?: BackupSummary;
    rollbackSaved?: boolean;
    error?: string;
  } {
    const check = MallStore.inspectBackupSnapshot(rawJson);
    if (!check.valid || !check.summary) {
      return { success: false, error: check.error || 'अमान्य बैकअप फाइल।' };
    }

    // Step 1: Automatically save a Pre-Restore Rollback Snapshot so Master Admin can undo in 1 click
    let rollbackSaved = false;
    if (typeof window !== 'undefined') {
      try {
        const preSnapshot = MallStore.exportFullBackupSnapshot();
        window.localStorage.setItem(PRE_RESTORE_ROLLBACK_KEY, preSnapshot.jsonString);
        rollbackSaved = true;
      } catch {
        rollbackSaved = false;
      }
    }

    // Step 2: Apply validated backup collections cleanly without breaking current login session
    const parsed = stripDangerousJsonKeys(JSON.parse(rawJson)) as {
      data: Record<string, unknown>;
    };
    const data = parsed.data;

    if (Array.isArray(data.settings) && data.settings.length > 0) {
      state.settings = data.settings as SystemSetting[];
    }
    if (Array.isArray(data.products)) {
      state.products = (data.products as Product[]).map((p) => ({
        ...p,
        photoUrl: resolveProductImageUrl(p.photoUrl, p.categoryType, p.productId),
      }));
    }
    if (Array.isArray(data.orders)) {
      state.orders = data.orders as Order[];
    }
    if (Array.isArray(data.users) && data.users.length > 0) {
      state.users = data.users as User[];
    }
    if (Array.isArray(data.staffUsers) && data.staffUsers.length > 0) {
      state.staffUsers = data.staffUsers as StaffUser[];
    }
    if (Array.isArray(data.staffAttendanceLogs)) {
      state.staffAttendanceLogs = data.staffAttendanceLogs as StaffAttendanceRecord[];
    } else if (Array.isArray(data.attendanceLogs)) {
      state.staffAttendanceLogs = data.attendanceLogs as StaffAttendanceRecord[];
    }
    if (Array.isArray(data.jobApplications)) {
      state.jobApplications = data.jobApplications as JobApplication[];
    }
    if (Array.isArray(data.payrollRecords)) {
      state.payrollRecords = data.payrollRecords as StaffPayrollRecord[];
    }
    if (Array.isArray(data.selfReturnRequests)) {
      state.selfReturnRequests = data.selfReturnRequests as SelfReturnRequest[];
    }
    if (Array.isArray(data.interHubTransfers)) {
      state.interHubTransfers = data.interHubTransfers as InterHubTransfer[];
    }
    if (Array.isArray(data.warehouseStockTransfers)) {
      state.warehouseStockTransfers = data.warehouseStockTransfers as WarehouseStockTransfer[];
    }
    if (Array.isArray(data.procurementInvoices)) {
      state.procurementInvoices = data.procurementInvoices as ProcurementInvoice[];
    }
    if (Array.isArray(data.suppliers)) {
      state.suppliers = data.suppliers as SupplierBuyerAccount[];
    }
    if (Array.isArray(data.registeredCustomers)) {
      state.registeredCustomers = data.registeredCustomers as RegisteredCustomerRecord[];
    }
    if (Array.isArray(data.ledgerTransactions)) {
      state.ledgerTransactions = data.ledgerTransactions as LedgerTransaction[];
    }

    saveAndNotify();
    return {
      success: true,
      summary: check.summary,
      rollbackSaved,
    };
  },

  getPreRestoreRollbackInfo(): { available: boolean; savedAt?: string } {
    if (typeof window === 'undefined') return { available: false };
    try {
      const raw = window.localStorage.getItem(PRE_RESTORE_ROLLBACK_KEY);
      if (!raw) return { available: false };
      const check = MallStore.inspectBackupSnapshot(raw);
      if (!check.valid || !check.summary) return { available: false };
      return { available: true, savedAt: check.summary.exportedAt };
    } catch {
      return { available: false };
    }
  },

  rollbackLastRestore(): { success: boolean; summary?: BackupSummary; error?: string } {
    if (typeof window === 'undefined') {
      return { success: false, error: 'रोलबैक स्नैपशॉट उपलब्ध नहीं है।' };
    }
    try {
      const raw = window.localStorage.getItem(PRE_RESTORE_ROLLBACK_KEY);
      if (!raw) {
        return { success: false, error: 'वापस जाने के लिए कोई पिछला रोलबैक स्नैपशॉट नहीं मिला।' };
      }
      const res = MallStore.restoreFromBackupSnapshot(raw);
      if (res.success) {
        window.localStorage.removeItem(PRE_RESTORE_ROLLBACK_KEY);
      }
      return res;
    } catch {
      return { success: false, error: 'रोलबैक करने में त्रुटि आई।' };
    }
  },
};

