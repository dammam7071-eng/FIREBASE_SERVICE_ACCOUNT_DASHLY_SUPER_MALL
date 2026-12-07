import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  CustomerProfile,
  InternshipDuration,
  JobApplication,
  JobApplicationStatus,
  JobApplicationType,
  JobPositionRole,
  Order,
  OrderStatus,
  PayrollPaymentMethod,
  PayrollStatus,
  Product,
  ProductCategory,
  RegisteredCustomerRecord,
  SelfReturnRequest,
  StaffAttendanceRecord,
  StaffPayrollRecord,
  StaffRole,
  StaffUser,
  SystemSetting,
  User,
} from '../types';
import {
  generateSecureOtp,
  hashCredential,
  isHashedCredential,
  isNonLoginMarker,
} from '../utils/security';

export type CloudStaffRole =
  | 'MasterAdmin'
  | 'GeneralManager'
  | 'BranchManager'
  | 'BranchSupervisor'
  | 'WarehouseStaff'
  | 'CashierAccountant';

export interface CloudStaffAccessInfo {
  email: string;
  staffUserId: string;
  name: string;
  role: CloudStaffRole;
  branchId: 'Banswara' | 'Sagwara' | 'Dungarpur' | 'ALL';
  status: 'active' | 'blocked';
}

export interface CloudSessionState {
  authReady: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isMasterAdmin: boolean;
  isAuthorizedCloudStaff: boolean;
  cloudStaffAccess: CloudStaffAccessInfo | null;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  cloudError: string | null;
  cloudProductCount: number;
  cloudBranchCount: number;
  cloudStoreHoursCount: number;
  cloudOrderCount: number;
  cloudCustomerCount: number;
  cloudJobAppCount: number;
  cloudPayrollCount: number;
}

export interface CloudPullHandlers {
  onCloudProducts: (products: Product[]) => void;
  onCloudBranches: (branches: Record<string, Partial<SystemSetting>>) => void;
  onCloudStoreHours: (hours: Record<string, { closingTime: string; isClosed: boolean }>) => void;
  onCloudCustomerProfile: (profile: Partial<CustomerProfile>) => void;
  onCloudCustomersDirectory?: (customers: RegisteredCustomerRecord[]) => void;
  onCloudOrders: (orders: CloudSyncedOrderPatch[], isAuthoritativeEmpty?: boolean) => void;
  onCloudSelfReturns: (returns: CloudSyncedSelfReturnPatch[]) => void;
  onCloudStaffRoster?: (staff: StaffUser[]) => void;
  onCloudAttendanceLogs?: (logs: StaffAttendanceRecord[]) => void;
  onCloudStaffAccessResolved?: (access: CloudStaffAccessInfo | null) => void;
  onCloudJobApplications?: (apps: JobApplication[]) => void;
  onCloudPayrollRecords?: (records: StaffPayrollRecord[]) => void;
}

export interface CloudSyncedOrderPatch {
  orderId: string;
  ownerUid: string;
  branchId: string;
  vendorId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: 'COD' | 'Online';
  status: OrderStatus;
  itemTotal: number;
  deliveryCharge: number;
  totalAmount: number;
  returnWalletUsed?: number;
  payableAfterWallet?: number;
  platformCommission?: number;
  tcsAmount?: number;
  tdsAmount?: number;
  vendorPayout?: number;
  deliveryOtp: string;
  parcelBarcode: string;
  items: {
    productId: string;
    name: string;
    barcode: string;
    quantity: number;
    price: number;
  }[];
  creditNoteNumber?: string;
  creditNoteReason?: string;
  createdAtIso?: string;
}

export interface CloudSyncedSelfReturnPatch {
  returnId: string;
  ownerUid: string;
  orderId: string;
  branchId: string;
  reason: string;
  refundAmount: number;
  status: 'PendingDropoff' | 'CreditedToWallet' | 'Rejected';
  createdAtIso?: string;
}

// Strict Sanitization & Blueprint Clamping Helpers (verbatim match with firebase-blueprint.json)
const sanitizeId = (val: string, fallback = 'ID_001'): string => {
  const cleaned = String(val || fallback).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || fallback;
};

const clampStr = (val: string | undefined, max: number, fallback = ''): string => {
  const s = String(val ?? fallback).trim();
  return s.slice(0, max);
};

const sanitizeBranchId = (branchId: string): 'Banswara' | 'Sagwara' | 'Dungarpur' => {
  if (branchId === 'Sagwara') return 'Sagwara';
  if (branchId === 'Dungarpur') return 'Dungarpur';
  return 'Banswara';
};

const sanitizePhone = (phone: string): string => {
  const cleaned = String(phone || '+91-9000000000')
    .replace(/[^0-9+\-\s]/g, '')
    .trim()
    .slice(0, 24);
  return cleaned.length >= 4 ? cleaned : '+91-9000000000';
};

const CLOUD_ELIGIBLE_ROLES: ReadonlySet<CloudStaffRole> = new Set([
  'MasterAdmin',
  'GeneralManager',
  'BranchManager',
  'BranchSupervisor',
  'WarehouseStaff',
  'CashierAccountant',
]);

export function isValidCloudStaffEmail(email: string | undefined): boolean {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || clean.length < 5 || clean.length > 160) return false;
  if (clean.endsWith('@dashly.in')) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(clean);
}

function isCloudEligibleRole(role: string): role is CloudStaffRole {
  return CLOUD_ELIGIBLE_ROLES.has(role as CloudStaffRole);
}

function sanitizeCloudBranchId(branchId: string): 'Banswara' | 'Sagwara' | 'Dungarpur' | 'ALL' {
  if (branchId === 'ALL') return 'ALL';
  return sanitizeBranchId(branchId);
}

let currentSession: CloudSessionState = {
  authReady: false,
  uid: null,
  email: null,
  displayName: null,
  emailVerified: false,
  isMasterAdmin: false,
  isAuthorizedCloudStaff: false,
  cloudStaffAccess: null,
  isSyncing: false,
  lastSyncedAt: null,
  cloudError: null,
  cloudProductCount: 0,
  cloudBranchCount: 0,
  cloudStoreHoursCount: 0,
  cloudOrderCount: 0,
  cloudCustomerCount: 0,
  cloudJobAppCount: 0,
  cloudPayrollCount: 0,
};

function isGlobalCloudManager(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (currentSession.isMasterAdmin) return true;
  const access = currentSession.cloudStaffAccess;
  return Boolean(
    access &&
      access.status === 'active' &&
      (access.role === 'MasterAdmin' || access.role === 'GeneralManager') &&
      access.branchId === 'ALL'
  );
}

function canEditCloudCatalog(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (isGlobalCloudManager()) return true;
  const access = currentSession.cloudStaffAccess;
  return Boolean(
    access &&
      access.status === 'active' &&
      (access.role === 'BranchManager' ||
        access.role === 'WarehouseStaff' ||
        access.role === 'BranchSupervisor')
  );
}

function canManageCloudBranchOps(targetBranchId: string): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (isGlobalCloudManager()) return true;
  const access = currentSession.cloudStaffAccess;
  if (!access || access.status !== 'active') return false;
  const allowedOpsRole =
    access.role === 'BranchManager' ||
    access.role === 'BranchSupervisor' ||
    access.role === 'WarehouseStaff' ||
    access.role === 'CashierAccountant';
  return allowedOpsRole && (access.branchId === 'ALL' || access.branchId === targetBranchId);
}

function canManageCloudStaffRecord(targetRole: string, targetBranchId: string): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (currentSession.isMasterAdmin) return true;
  if (isGlobalCloudManager()) return targetRole !== 'MasterAdmin';
  const access = currentSession.cloudStaffAccess;
  if (!access || access.status !== 'active') return false;
  if (access.role === 'BranchManager') {
    return (
      targetBranchId === access.branchId &&
      targetRole !== 'MasterAdmin' &&
      targetRole !== 'GeneralManager' &&
      targetRole !== 'BranchManager'
    );
  }
  return false;
}

function canWriteStaffCloudAccessDoc(targetRole: CloudStaffRole, targetBranchId: string): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (currentSession.isMasterAdmin) return true;
  if (isGlobalCloudManager()) return targetRole !== 'MasterAdmin';
  const access = currentSession.cloudStaffAccess;
  if (!access || access.status !== 'active') return false;
  if (access.role === 'BranchManager') {
    return (
      targetBranchId === access.branchId &&
      (targetRole === 'BranchSupervisor' ||
        targetRole === 'WarehouseStaff' ||
        targetRole === 'CashierAccountant')
    );
  }
  return false;
}

async function resolveCloudStaffAccessForUser(
  user: FirebaseUser
): Promise<CloudStaffAccessInfo | null> {
  if (!user.email || !user.emailVerified) return null;
  const emailLower = user.email.trim().toLowerCase();
  if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return {
      email: emailLower,
      staffUserId: 'STAFF-ADMIN-01',
      name: user.displayName || 'Bharat Kumar Luhar (Master Admin)',
      role: 'MasterAdmin',
      branchId: 'ALL',
      status: 'active',
    };
  }
  if (!isValidCloudStaffEmail(emailLower)) return null;
  try {
    const snap = await getDoc(doc(db, 'staff_cloud_access', emailLower));
    if (!snap.exists()) return null;
    const raw = snap.data();
    const roleStr = String(raw.role || '');
    if (raw.status !== 'active' || !isCloudEligibleRole(roleStr)) {
      return null;
    }
    return {
      email: emailLower,
      staffUserId: sanitizeId(String(raw.staffUserId || 'STAFF-CLOUD')),
      name: clampStr(String(raw.name || user.displayName || 'Dashly Staff'), 120, 'Dashly Staff'),
      role: roleStr,
      branchId: sanitizeCloudBranchId(String(raw.branchId || 'Banswara')),
      status: 'active',
    };
  } catch {
    return null;
  }
}

const sessionListeners = new Set<(s: CloudSessionState) => void>();
let activeUnsubs: Unsubscribe[] = [];
let publicUnsubs: Unsubscribe[] = [];
let pullHandlers: CloudPullHandlers | null = null;

function notifySessionListeners() {
  const snapshot = { ...currentSession };
  sessionListeners.forEach((cb) => cb(snapshot));
}

function clearPrivateListeners() {
  activeUnsubs.forEach((u) => u());
  activeUnsubs = [];
}

function clearPublicListeners() {
  publicUnsubs.forEach((u) => u());
  publicUnsubs = [];
}

function tsToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function tsToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isNaN(t) ? Date.now() : t;
  }
  return Date.now();
}

// Exact pre-launch demo orders & seeded 388-piece warehouse fingerprint (NEVER matches real future orders/stock)
const LEGACY_PRELAUNCH_ORDER_IDS = new Set([
  'ORD-81427500',
  'ORD-81405696',
  'ORD-81346946',
  'ORD-80972199',
]);
const LEGACY_PRELAUNCH_CUTOFF_MS = Date.parse('2026-11-29T11:00:00.000Z');

function isLegacySeededDemoCatalog(list: Product[]): boolean {
  const p201 = list.find((p) => p.productId === 'PROD-WH-201');
  const p202 = list.find((p) => p.productId === 'PROD-WH-202');
  const p205 = list.find((p) => p.productId === 'PROD-WH-205');
  if (!p201 || !p202 || !p205) return false;
  return (
    p201.branchStock?.Banswara === 18 &&
    p201.branchStock?.Sagwara === 11 &&
    p201.branchStock?.Dungarpur === 14 &&
    p202.branchStock?.Banswara === 24 &&
    p202.branchStock?.Sagwara === 9 &&
    p202.branchStock?.Dungarpur === 4 &&
    p205.branchStock?.Banswara === 32 &&
    p205.branchStock?.Sagwara === 18 &&
    p205.branchStock?.Dungarpur === 21
  );
}

let autoCleanupAttempted = false;

async function autoCleanLegacyPreLaunchCloudData(user: FirebaseUser): Promise<void> {
  if (autoCleanupAttempted) return;
  if (user.email !== BOOTSTRAPPED_ADMIN_EMAIL || !user.emailVerified) return;
  autoCleanupAttempted = true;

  try {
    // 1. Delete ONLY legacy pre-launch demo orders (created before launch cutoff or known demo IDs)
    const ordersSnap = await getDocs(collection(db, 'orders'));
    for (const d of ordersSnap.docs) {
      const raw = d.data();
      const orderId = String(raw.orderId || d.id);
      const createdMs = tsToMs(raw.createdAt);
      if (LEGACY_PRELAUNCH_ORDER_IDS.has(orderId) || createdMs < LEGACY_PRELAUNCH_CUTOFF_MS) {
        await deleteDoc(d.ref);
      }
    }

    // 2. Delete ONLY legacy pre-launch self_returns & demo customer profiles
    try {
      const srSnap = await getDocs(collection(db, 'self_returns'));
      for (const d of srSnap.docs) {
        if (tsToMs(d.data().createdAt) < LEGACY_PRELAUNCH_CUTOFF_MS) {
          await deleteDoc(d.ref);
        }
      }
    } catch {
      // ignore if empty
    }

    try {
      const custSnap = await getDocs(collection(db, 'customer_profiles'));
      for (const d of custSnap.docs) {
        if (tsToMs(d.data().createdAt) < LEGACY_PRELAUNCH_CUTOFF_MS) {
          await deleteDoc(d.ref);
        }
      }
    } catch {
      // ignore if empty
    }

    // 3. Zero out cloud products ONLY if they still carry the exact legacy 388-piece seeded demo stock
    const productsSnap = await getDocs(collection(db, 'products'));
    const cloudProds: Product[] = productsSnap.docs.map((d) => {
      const raw = d.data();
      return {
        productId: String(raw.productId || d.id),
        vendorId: String(raw.vendorId || 'VND-101'),
        isDashboardAdminProduct: Boolean(
          raw.isDashboardAdminProduct || raw.vendorId === 'ADMIN_WAREHOUSE'
        ),
        name: String(raw.name || ''),
        normalizedName: '',
        barcode: String(raw.barcode || d.id),
        photoUrl: String(raw.photoUrl || ''),
        price: Number(raw.price || 0),
        stockQuantity: Number(raw.stockQuantity || 0),
        branchStock:
          raw.branchStock && typeof raw.branchStock === 'object'
            ? (raw.branchStock as Record<string, number>)
            : undefined,
        categoryType: (raw.categoryType as ProductCategory) || 'DailyNeeds',
        isActiveSeasonal: Boolean(raw.isActiveSeasonal),
        isBlockedByAdmin: Boolean(raw.isBlockedByAdmin),
        createdAt: tsToIso(raw.createdAt),
      };
    });

    if (isLegacySeededDemoCatalog(cloudProds)) {
      for (const d of productsSnap.docs) {
        try {
          await updateDoc(d.ref, {
            stockQuantity: 0,
            branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
            updatedAt: serverTimestamp(),
          });
        } catch {
          await deleteDoc(d.ref);
        }
      }
    }
  } catch (err) {
    console.warn('Auto pre-launch cloud cleanup notice:', err);
  }
}

async function ensureBootstrappedAdminRecord(user: FirebaseUser) {
  if (user.email !== BOOTSTRAPPED_ADMIN_EMAIL || !user.emailVerified) return;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', sanitizeId(user.uid));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: sanitizeId(user.uid),
        email: clampStr(user.email, 160, BOOTSTRAPPED_ADMIN_EMAIL),
        name: clampStr(user.displayName || 'Bharat Kumar Luhar', 120, 'Bharat Kumar Luhar'),
        role: 'MasterAdmin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function attachPublicCatalogListeners() {
  if (!pullHandlers) return;
  clearPublicListeners();

  // Products catalog (non-PII storefront items)
  publicUnsubs.push(
    onSnapshot(
      collection(db, 'products'),
      (snap) => {
        currentSession.cloudProductCount = snap.size;
        notifySessionListeners();
        if (snap.empty) return;
        const list: Product[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            productId: String(raw.productId || d.id),
            vendorId: String(raw.vendorId || 'VND-101'),
            isDashboardAdminProduct: Boolean(
              raw.isDashboardAdminProduct || raw.vendorId === 'ADMIN_WAREHOUSE'
            ),
            name: String(raw.name || 'Dashly Product'),
            normalizedName: String(raw.name || '').toLowerCase(),
            barcode: String(raw.barcode || d.id),
            photoUrl: String(raw.photoUrl || ''),
            price: Number(raw.price || 0),
            stockQuantity: Number(raw.stockQuantity || 0),
            branchStock:
              raw.branchStock && typeof raw.branchStock === 'object'
                ? (raw.branchStock as Record<string, number>)
                : undefined,
            categoryType: (raw.categoryType as ProductCategory) || 'DailyNeeds',
            isActiveSeasonal: Boolean(raw.isActiveSeasonal),
            isBlockedByAdmin: Boolean(raw.isBlockedByAdmin),
            customDeliveryFee:
              raw.isDashboardAdminProduct || raw.vendorId === 'ADMIN_WAREHOUSE'
                ? Math.max(0, Number(raw.customDeliveryFee ?? 0))
                : 0,
            shelfRack: raw.shelfRack ? String(raw.shelfRack) : undefined,
            createdAt: tsToIso(raw.createdAt),
          };
        });
        const normalizedList = isLegacySeededDemoCatalog(list)
          ? list.map((p) => ({
              ...p,
              stockQuantity: 0,
              branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
            }))
          : list;
        pullHandlers?.onCloudProducts(normalizedList);
      },
      (error) => {
        console.warn('Public products snapshot notice:', error.message);
      }
    )
  );

  // Branch delivery & operations configs (non-PII)
  publicUnsubs.push(
    onSnapshot(
      collection(db, 'branches'),
      (snap) => {
        currentSession.cloudBranchCount = snap.size;
        notifySessionListeners();
        if (snap.empty) return;
        const out: Record<string, Partial<SystemSetting>> = {};
        snap.docs.forEach((d) => {
          const raw = d.data();
          const bId = sanitizeBranchId(String(raw.branchId || d.id));
          out[bId] = {
            branchId: bId,
            manualDeliveryCharge: Number(raw.manualDeliveryCharge ?? 0),
            billingFirmName: raw.billingFirmName ? String(raw.billingFirmName) : undefined,
            gstin: raw.gstin ? String(raw.gstin) : undefined,
            ...(raw.maxCodCashLimitPerRider !== undefined
              ? { maxCodCashLimitPerRider: Number(raw.maxCodCashLimitPerRider) }
              : {}),
            ...(raw.customerCareNumber ? { customerCareNumber: String(raw.customerCareNumber) } : {}),
            ...(raw.riderSupportNumber ? { riderSupportNumber: String(raw.riderSupportNumber) } : {}),
            ...(raw.vendorHelplineNumber ? { vendorHelplineNumber: String(raw.vendorHelplineNumber) } : {}),
            ...(raw.tradeLicenseNo ? { tradeLicenseNo: String(raw.tradeLicenseNo) } : {}),
          };
        });
        pullHandlers?.onCloudBranches(out);
      },
      (error) => {
        console.warn('Public branches snapshot notice:', error.message);
      }
    )
  );

  // Store closing hours & open/closed status (non-PII)
  publicUnsubs.push(
    onSnapshot(
      collection(db, 'store_hours'),
      (snap) => {
        currentSession.cloudStoreHoursCount = snap.size;
        notifySessionListeners();
        if (snap.empty) return;
        const hoursMap: Record<string, { closingTime: string; isClosed: boolean }> = {};
        snap.docs.forEach((d) => {
          const raw = d.data();
          hoursMap[String(raw.vendorId || d.id)] = {
            closingTime: String(raw.closingTime || '21:30'),
            isClosed: Boolean(raw.isClosed),
          };
        });
        pullHandlers?.onCloudStoreHours(hoursMap);
      },
      (error) => {
        console.warn('Store hours snapshot notice:', error.message);
      }
    )
  );
}

function attachAuthenticatedPrivateListeners(
  user: FirebaseUser,
  isMasterAdmin: boolean,
  cloudStaffAccess: CloudStaffAccessInfo | null
) {
  if (!pullHandlers || !user.emailVerified) return;
  clearPrivateListeners();

  const uid = sanitizeId(user.uid);
  const isGlobalMgr =
    isMasterAdmin ||
    Boolean(
      cloudStaffAccess &&
        cloudStaffAccess.status === 'active' &&
        (cloudStaffAccess.role === 'MasterAdmin' || cloudStaffAccess.role === 'GeneralManager') &&
        cloudStaffAccess.branchId === 'ALL'
    );
  const isBranchStaff = Boolean(
    !isGlobalMgr &&
      cloudStaffAccess &&
      cloudStaffAccess.status === 'active' &&
      cloudStaffAccess.branchId !== 'ALL'
  );
  const staffBranch = isBranchStaff ? sanitizeBranchId(cloudStaffAccess!.branchId) : null;
  const isBranchMgr = Boolean(isBranchStaff && cloudStaffAccess?.role === 'BranchManager');

  // 1. Customer Profile Listener (strictly scoped to own doc)
  const profilePath = `customer_profiles/${uid}`;
  activeUnsubs.push(
    onSnapshot(
      doc(db, 'customer_profiles', uid),
      (snap) => {
        if (!snap.exists()) return;
        const raw = snap.data();
        pullHandlers?.onCloudCustomerProfile({
          isRegistered: Boolean(raw.isRegistered),
          name: String(raw.name || ''),
          phone: String(raw.phone || ''),
          address: String(raw.address || ''),
          selectedBranchId: sanitizeBranchId(String(raw.selectedBranchId || 'Banswara')),
          homeTown: raw.homeTown ? String(raw.homeTown) : undefined,
          termsAccepted: Boolean(raw.termsAccepted),
          jurisdictionAccepted: String(raw.jurisdictionAccepted || 'Gadhi Court (गाढ़ी कोर्ट)'),
          returnWalletBalance: Number(raw.returnWalletBalance || 0),
        });
        currentSession.lastSyncedAt = new Date().toISOString();
        notifySessionListeners();
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    )
  );

  // 1B. Master Admin & General Manager Full Customer Directory Listener (All 3 Hubs)
  if (isGlobalMgr) {
    const customersPath = 'customer_profiles';
    activeUnsubs.push(
      onSnapshot(
        collection(db, customersPath),
        (snap) => {
          currentSession.cloudCustomerCount = snap.size;
          notifySessionListeners();
          const directory: RegisteredCustomerRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              customerId: String(raw.ownerUid || d.id),
              name: String(raw.name || 'ग्राहक'),
              phone: String(raw.phone || ''),
              address: String(raw.address || ''),
              branchId: sanitizeBranchId(String(raw.selectedBranchId || 'Banswara')),
              homeTown: raw.homeTown ? String(raw.homeTown) : undefined,
              returnWalletBalance: Number(raw.returnWalletBalance || 0),
              registeredAt: tsToIso(raw.createdAt) || tsToIso(raw.updatedAt) || new Date().toISOString(),
              source: 'cloud',
            };
          });
          pullHandlers?.onCloudCustomersDirectory?.(directory);
          currentSession.lastSyncedAt = new Date().toISOString();
          notifySessionListeners();
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, customersPath);
        }
      )
    );
  }

  // 1C. Live Staff Roster Listener (Global Managers see all; Branch Managers see own hub via where filter)
  if (isGlobalMgr || (isBranchMgr && staffBranch)) {
    const staffRosterPath = 'staff_roster';
    const rosterQuery = isGlobalMgr
      ? collection(db, staffRosterPath)
      : query(collection(db, staffRosterPath), where('branchId', '==', staffBranch));

    activeUnsubs.push(
      onSnapshot(
        rosterQuery,
        (snap) => {
          const staffList: StaffUser[] = snap.docs.map((d) => {
            const raw = d.data();
            const rawBranch = String(raw.branchId || 'Banswara');
            const validBranch =
              rawBranch === 'ALL'
                ? 'ALL'
                : sanitizeBranchId(rawBranch);
            return {
              userId: String(raw.userId || d.id),
              name: String(raw.name || 'Dashly Staff'),
              phone: String(raw.phone || '9414000001'),
              email: String(raw.email || `${raw.phone || d.id}@dashly.in`),
              password: String(raw.password || 'PASSWORD_RESET_REQUIRED'),
              role: (raw.role as StaffRole) || 'WarehouseStaff',
              customRoleTitle: raw.customRoleTitle ? String(raw.customRoleTitle) : undefined,
              requiresPortalLogin:
                typeof raw.requiresPortalLogin === 'boolean' ? raw.requiresPortalLogin : true,
              shiftTiming: raw.shiftTiming ? String(raw.shiftTiming) : undefined,
              addedBy: raw.addedBy ? String(raw.addedBy) : undefined,
              branchId: validBranch,
              status: raw.status === 'blocked' ? 'blocked' : 'active',
              monthlyBasicSalary:
                typeof raw.monthlyBasicSalary === 'number' && raw.monthlyBasicSalary >= 0
                  ? Math.min(500000, raw.monthlyBasicSalary)
                  : undefined,
              createdAt: tsToIso(raw.createdAt),
            };
          });
          if (staffList.length > 0) {
            pullHandlers?.onCloudStaffRoster?.(staffList);
          }
          currentSession.lastSyncedAt = new Date().toISOString();
          notifySessionListeners();
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, staffRosterPath);
        }
      )
    );
  }

  // 1D. Live Warehouse Attendance Logs Listener (Global Managers all; Branch Staff own hub)
  if (isGlobalMgr || (isBranchStaff && staffBranch)) {
    const attendancePath = 'attendance_logs';
    const attendanceQuery = isGlobalMgr
      ? collection(db, attendancePath)
      : query(collection(db, attendancePath), where('branchId', '==', staffBranch));

    activeUnsubs.push(
      onSnapshot(
        attendanceQuery,
        (snap) => {
          const logs: StaffAttendanceRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              attendanceId: String(raw.attendanceId || d.id),
              staffUserId: String(raw.staffUserId || ''),
              staffName: String(raw.staffName || 'Dashly Staff'),
              staffPhone: String(raw.staffPhone || '9414000001'),
              staffRole: String(raw.staffRole || 'WarehouseStaff'),
              branchId: sanitizeBranchId(String(raw.branchId || 'Banswara')),
              dateStr: String(raw.dateStr || new Date().toISOString().slice(0, 10)),
              checkInTime: String(raw.checkInTime || tsToIso(raw.createdAt)),
              checkOutTime: raw.checkOutTime ? String(raw.checkOutTime) : undefined,
              totalHoursWorked:
                typeof raw.totalHoursWorked === 'number' ? raw.totalHoursWorked : undefined,
              isLate: Boolean(raw.isLate),
              status: raw.status === 'Checked_Out' ? 'Checked_Out' : 'Present_OnDuty',
            };
          });
          if (logs.length > 0) {
            pullHandlers?.onCloudAttendanceLogs?.(logs);
          }
          currentSession.lastSyncedAt = new Date().toISOString();
          notifySessionListeners();
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, attendancePath);
        }
      )
    );
  }

  // 2. Orders Listener (Global Managers all; Branch Staff own branchId; Customer strictly ownerUid == uid)
  const ordersPath = 'orders';
  const ordersQuery = isGlobalMgr
    ? collection(db, ordersPath)
    : isBranchStaff && staffBranch
    ? query(collection(db, ordersPath), where('branchId', '==', staffBranch))
    : query(collection(db, ordersPath), where('ownerUid', '==', uid));

  activeUnsubs.push(
    onSnapshot(
      ordersQuery,
      (snap) => {
        currentSession.cloudOrderCount = snap.size;
        notifySessionListeners();
        if (snap.empty) {
          if (isMasterAdmin) {
            pullHandlers?.onCloudOrders([], true);
          }
          return;
        }
        const patches: CloudSyncedOrderPatch[] = snap.docs
          .filter((d) => {
            const raw = d.data();
            const oId = String(raw.orderId || d.id);
            return !LEGACY_PRELAUNCH_ORDER_IDS.has(oId) && tsToMs(raw.createdAt) >= LEGACY_PRELAUNCH_CUTOFF_MS;
          })
          .map((d) => {
            const raw = d.data();
            return {
              orderId: String(raw.orderId || d.id),
              ownerUid: String(raw.ownerUid || uid),
              branchId: sanitizeBranchId(String(raw.branchId || 'Banswara')),
              vendorId: String(raw.vendorId || 'VND-101'),
              customerName: String(raw.customerName || 'ग्राहक'),
              customerPhone: String(raw.customerPhone || ''),
              customerAddress: String(raw.customerAddress || ''),
              paymentMethod: raw.paymentMethod === 'COD' ? 'COD' : 'Online',
              status: (raw.status as OrderStatus) || 'Pending',
              itemTotal: Number(raw.itemTotal || 0),
              deliveryCharge: Number(raw.deliveryCharge || 0),
              totalAmount: Number(raw.totalAmount || 0),
              returnWalletUsed: Number(raw.returnWalletUsed || 0),
              payableAfterWallet: Number(raw.payableAfterWallet ?? raw.totalAmount ?? 0),
              platformCommission: Number(raw.platformCommission || 0),
              tcsAmount: Number(raw.tcsAmount || 0),
              tdsAmount: Number(raw.tdsAmount || 0),
              vendorPayout: Number(raw.vendorPayout || 0),
              deliveryOtp: String(raw.deliveryOtp || '').replace(/\D/g, '').slice(0, 6) || generateSecureOtp(),
              parcelBarcode: String(raw.parcelBarcode || `PKG-${d.id}`),
              items: Array.isArray(raw.items) ? raw.items : [],
              creditNoteNumber: raw.creditNoteNumber ? String(raw.creditNoteNumber) : undefined,
              creditNoteReason: raw.creditNoteReason ? String(raw.creditNoteReason) : undefined,
              createdAtIso: tsToIso(raw.createdAt),
            };
          });
        currentSession.cloudOrderCount = patches.length;
        if (patches.length === 0 && isMasterAdmin) {
          pullHandlers?.onCloudOrders([], true);
        } else if (patches.length > 0) {
          pullHandlers?.onCloudOrders(patches);
        }
        currentSession.lastSyncedAt = new Date().toISOString();
        notifySessionListeners();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      }
    )
  );

  // 3. Self-Return Warehouse Passes Listener
  const selfReturnsPath = 'self_returns';
  const srQuery = isGlobalMgr
    ? collection(db, selfReturnsPath)
    : isBranchStaff && staffBranch
    ? query(collection(db, selfReturnsPath), where('branchId', '==', staffBranch))
    : query(collection(db, selfReturnsPath), where('ownerUid', '==', uid));

  activeUnsubs.push(
    onSnapshot(
      srQuery,
      (snap) => {
        if (snap.empty) return;
        const list: CloudSyncedSelfReturnPatch[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            returnId: String(raw.returnId || d.id),
            ownerUid: String(raw.ownerUid || uid),
            orderId: String(raw.orderId || ''),
            branchId: sanitizeBranchId(String(raw.branchId || 'Banswara')),
            reason: String(raw.reason || ''),
            refundAmount: Number(raw.refundAmount || 0),
            status:
              (raw.status as 'PendingDropoff' | 'CreditedToWallet' | 'Rejected') ||
              'PendingDropoff',
            createdAtIso: tsToIso(raw.createdAt),
          };
        });
        pullHandlers?.onCloudSelfReturns(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, selfReturnsPath);
      }
    )
  );

  // 4. Job & Internship Applications Listener (Global Managers all; Branch Managers own hub; Verified Applicant own uid)
  const jobAppsPath = 'job_applications';
  const jobAppsQuery = isGlobalMgr
    ? collection(db, jobAppsPath)
    : isBranchMgr && staffBranch
    ? query(collection(db, jobAppsPath), where('branchId', '==', staffBranch))
    : query(collection(db, jobAppsPath), where('ownerUid', '==', uid));

  activeUnsubs.push(
    onSnapshot(
      jobAppsQuery,
      (snap) => {
        currentSession.cloudJobAppCount = snap.size;
        const apps: JobApplication[] = snap.docs.map((d) => {
          const raw = d.data();
          const rawBranch = String(raw.branchId || 'Banswara');
          return {
            applicationId: String(raw.applicationId || d.id),
            ownerUid: String(raw.ownerUid || uid),
            applicationType:
              raw.applicationType === 'Internship' ? 'Internship' : ('FullTimeJob' as JobApplicationType),
            positionRole: (raw.positionRole as JobPositionRole) || 'BranchSupervisor',
            internshipDuration: (raw.internshipDuration as InternshipDuration) || 'None',
            branchId: rawBranch === 'ALL' ? 'ALL' : sanitizeBranchId(rawBranch),
            applicantName: String(raw.applicantName || 'Applicant'),
            phone: String(raw.phone || ''),
            email: raw.email ? String(raw.email) : undefined,
            cityAddress: String(raw.cityAddress || ''),
            education: String(raw.education || ''),
            experienceSummary: raw.experienceSummary ? String(raw.experienceSummary) : undefined,
            expectedSalaryOrStipend: raw.expectedSalaryOrStipend
              ? String(raw.expectedSalaryOrStipend)
              : undefined,
            status: (raw.status as JobApplicationStatus) || 'New',
            interviewNote: raw.interviewNote ? String(raw.interviewNote) : undefined,
            certificateNumber: raw.certificateNumber ? String(raw.certificateNumber) : undefined,
            startDate: raw.startDate ? String(raw.startDate) : undefined,
            endDate: raw.endDate ? String(raw.endDate) : undefined,
            createdAt: tsToIso(raw.createdAt),
            updatedAt: tsToIso(raw.updatedAt),
          };
        });
        pullHandlers?.onCloudJobApplications?.(apps);
        currentSession.lastSyncedAt = new Date().toISOString();
        notifySessionListeners();
      },
      (error) => {
        console.warn('Job applications snapshot notice:', error.message);
      }
    )
  );

  // 5. Staff Payroll & Salary Slips Listener (Global Managers all; Branch Managers own hub)
  if (isGlobalMgr || (isBranchMgr && staffBranch)) {
    const payrollPath = 'staff_payroll';
    const payrollQuery = isGlobalMgr
      ? collection(db, payrollPath)
      : query(collection(db, payrollPath), where('branchId', '==', staffBranch));

    activeUnsubs.push(
      onSnapshot(
        payrollQuery,
        (snap) => {
          currentSession.cloudPayrollCount = snap.size;
          const records: StaffPayrollRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            const rawBranch = String(raw.branchId || 'Banswara');
            return {
              payrollId: String(raw.payrollId || d.id),
              monthKey: String(raw.monthKey || new Date().toISOString().slice(0, 7)),
              slipNumber: String(raw.slipNumber || `SAL-${d.id}`),
              staffUserId: String(raw.staffUserId || ''),
              staffName: String(raw.staffName || 'Dashly Staff'),
              staffPhone: String(raw.staffPhone || '9414000001'),
              staffRole: String(raw.staffRole || 'WarehouseStaff'),
              branchId: rawBranch === 'ALL' ? 'ALL' : sanitizeBranchId(rawBranch),
              monthlyBasicSalary: Number(raw.monthlyBasicSalary || 0),
              totalDaysInMonth: Number(raw.totalDaysInMonth || 30),
              paidOffDays: Number(raw.paidOffDays || 0),
              presentDays: Number(raw.presentDays || 0),
              lateDays: Number(raw.lateDays || 0),
              totalHoursWorked: Number(raw.totalHoursWorked || 0),
              payableDays: Number(raw.payableDays || 0),
              earnedBasic: Number(raw.earnedBasic || 0),
              overtimeBonus: Number(raw.overtimeBonus || 0),
              advanceDeduction: Number(raw.advanceDeduction || 0),
              lateOtherDeduction: Number(raw.lateOtherDeduction || 0),
              netPayableSalary: Number(raw.netPayableSalary || 0),
              status: raw.status === 'Paid' ? ('Paid' as PayrollStatus) : ('Draft' as PayrollStatus),
              paymentMethod:
                raw.paymentMethod === 'UPI' ||
                raw.paymentMethod === 'BANK_TRANSFER' ||
                raw.paymentMethod === 'CASH'
                  ? (raw.paymentMethod as PayrollPaymentMethod)
                  : undefined,
              paymentReference: raw.paymentReference ? String(raw.paymentReference) : undefined,
              paidAt: raw.paidAt ? String(raw.paidAt) : undefined,
              paidBy: raw.paidBy ? String(raw.paidBy) : undefined,
              notes: raw.notes ? String(raw.notes) : undefined,
              createdAt: tsToIso(raw.createdAt),
              updatedAt: tsToIso(raw.updatedAt),
            };
          });
          pullHandlers?.onCloudPayrollRecords?.(records);
          currentSession.lastSyncedAt = new Date().toISOString();
          notifySessionListeners();
        },
        (error) => {
          console.warn('Staff payroll snapshot notice:', error.message);
        }
      )
    );
  }
}

export const FirebaseSyncService = {
  init(handlers: CloudPullHandlers) {
    pullHandlers = handlers;
    attachPublicCatalogListeners();

    onAuthStateChanged(auth, async (user) => {
      clearPrivateListeners();

      if (user) {
        const isMasterAdmin =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          Boolean(user.emailVerified);
        const cloudStaffAccess = user.emailVerified
          ? await resolveCloudStaffAccessForUser(user)
          : null;

        currentSession = {
          ...currentSession,
          authReady: true,
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          emailVerified: user.emailVerified,
          isMasterAdmin,
          isAuthorizedCloudStaff: Boolean(cloudStaffAccess && cloudStaffAccess.status === 'active'),
          cloudStaffAccess,
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          cloudError: null,
        };
        notifySessionListeners();
        pullHandlers?.onCloudStaffAccessResolved?.(cloudStaffAccess);

        if (isMasterAdmin) {
          try {
            await ensureBootstrappedAdminRecord(user);
            await autoCleanLegacyPreLaunchCloudData(user);
          } catch (e) {
            currentSession.cloudError = e instanceof Error ? e.message : String(e);
            notifySessionListeners();
          }
        }

        if (user.emailVerified) {
          attachAuthenticatedPrivateListeners(user, isMasterAdmin, cloudStaffAccess);
        }
      } else {
        currentSession = {
          ...currentSession,
          authReady: true,
          uid: null,
          email: null,
          displayName: null,
          emailVerified: false,
          isMasterAdmin: false,
          isAuthorizedCloudStaff: false,
          cloudStaffAccess: null,
          isSyncing: false,
          cloudOrderCount: 0,
          cloudCustomerCount: 0,
          cloudJobAppCount: 0,
        };
        notifySessionListeners();
        pullHandlers?.onCloudStaffAccessResolved?.(null);
      }
    });
  },

  subscribeSession(cb: (s: CloudSessionState) => void): () => void {
    sessionListeners.add(cb);
    cb({ ...currentSession });
    return () => {
      sessionListeners.delete(cb);
    };
  },

  getSession(): CloudSessionState {
    return { ...currentSession };
  },

  async resolveActiveCloudStaffAccess(): Promise<CloudStaffAccessInfo | null> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return null;
    const access = await resolveCloudStaffAccessForUser(user);
    currentSession = {
      ...currentSession,
      email: user.email,
      displayName: user.displayName,
      emailVerified: user.emailVerified,
      isMasterAdmin:
        user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        Boolean(user.emailVerified),
      isAuthorizedCloudStaff: Boolean(access && access.status === 'active'),
      cloudStaffAccess: access,
    };
    notifySessionListeners();
    return access;
  },

  async signInWithGooglePopup(): Promise<{ success: boolean; error?: string }> {
    try {
      currentSession.isSyncing = true;
      currentSession.cloudError = null;
      notifySessionListeners();

      const res = await signInWithPopup(auth, googleProvider);
      if (
        res.user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        res.user.emailVerified
      ) {
        await ensureBootstrappedAdminRecord(res.user);
      }

      const access = res.user.emailVerified
        ? await resolveCloudStaffAccessForUser(res.user)
        : null;
      currentSession = {
        ...currentSession,
        uid: res.user.uid,
        email: res.user.email,
        displayName: res.user.displayName,
        emailVerified: res.user.emailVerified,
        isMasterAdmin:
          res.user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          Boolean(res.user.emailVerified),
        isAuthorizedCloudStaff: Boolean(access && access.status === 'active'),
        cloudStaffAccess: access,
        isSyncing: false,
      };
      notifySessionListeners();
      return { success: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      currentSession.isSyncing = false;
      currentSession.cloudError = msg;
      notifySessionListeners();
      return { success: false, error: msg };
    }
  },

  async signOutFromCloud(): Promise<void> {
    clearPrivateListeners();
    await signOut(auth);
  },

  // Push Full Catalog, Branch Settings & Closing Times from Master Admin or General Manager to Cloud
  async pushCatalogAndBranchesToCloud(
    products: Product[],
    settings: SystemSetting[],
    users: User[] = []
  ): Promise<{ success: boolean; count: number; error?: string }> {
    if (!isGlobalCloudManager()) {
      return {
        success: false,
        count: 0,
        error: 'क्लाउड कैटलॉग सिंक करने के लिए कृपया Master Admin या General Manager के अधिकृत Google अकाउंट से साइन-इन करें।',
      };
    }

    currentSession.isSyncing = true;
    notifySessionListeners();

    try {
      // Query existing product IDs first so re-syncing updates cleanly without mutating createdAt!
      const existingProductsSnap = await getDocs(collection(db, 'products'));
      const existingProductIds = new Set(existingProductsSnap.docs.map((d) => d.id));

      const batch = writeBatch(db);
      let count = 0;

      for (const s of settings.slice(0, 3)) {
        const bId = sanitizeBranchId(s.branchId);
        const branchRef = doc(db, 'branches', bId);
        const gstinClean = String(s.gstin || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 32);
        batch.set(branchRef, {
          branchId: bId,
          name: clampStr(`Dashly Super Mall (${bId})`, 120),
          manualDeliveryCharge: Math.max(0, Math.min(5000, Number(s.manualDeliveryCharge ?? 0))),
          billingFirmName: clampStr(s.billingFirmName || `Dashly Super Mall (${bId})`, 160),
          gstin: gstinClean,
          maxCodCashLimitPerRider: Math.max(
            0,
            Math.min(100000, Number(s.maxCodCashLimitPerRider ?? 1000))
          ),
          customerCareNumber: sanitizePhone(s.customerCareNumber || '+91-1800-296-1001'),
          riderSupportNumber: sanitizePhone(s.riderSupportNumber || '+91-1800-296-1002'),
          vendorHelplineNumber: sanitizePhone(s.vendorHelplineNumber || '+91-1800-296-1003'),
          tradeLicenseNo: clampStr(s.tradeLicenseNo || '12221034000189', 48),
          updatedAt: serverTimestamp(),
        });
        count++;
      }

      // Sync Store Closing Times & Open/Closed Status for Vendors
      const vendorUsers = users.filter(
        (u) =>
          u.role === 'LargeVendorWeb' ||
          u.role === 'SmallVendorApp' ||
          u.role === 'BranchManager'
      );
      for (const v of vendorUsers.slice(0, 50)) {
        const vId = sanitizeId(v.userId);
        const rawTime = String(v.closingTime || '21:30').trim();
        const validClosing = /^[0-9:]{4,5}$/.test(rawTime) ? rawTime : '21:30';
        batch.set(doc(db, 'store_hours', vId), {
          vendorId: vId,
          branchId: sanitizeBranchId(v.branchId),
          shopName: clampStr(v.shopName || v.name, 160, 'Dashly Store'),
          closingTime: validClosing,
          isClosed: Boolean(v.isClosed),
          updatedAt: serverTimestamp(),
        });
        count++;
      }

      for (const p of products.slice(0, 200)) {
        const pId = sanitizeId(p.productId);
        const prodRef = doc(db, 'products', pId);
        const baseFields = {
          productId: pId,
          vendorId: sanitizeId(p.vendorId, 'VND-101'),
          name: clampStr(p.name, 180, 'Product'),
          barcode: sanitizeId(p.barcode, pId).slice(0, 64),
          photoUrl: clampStr(p.photoUrl, 600),
          price: Math.max(0, Math.min(1000000, Number(p.price || 0))),
          stockQuantity: Math.max(0, Math.min(1000000, Number(p.stockQuantity || 0))),
          branchStock: p.branchStock || {
            Banswara: p.stockQuantity || 0,
            Sagwara: p.stockQuantity || 0,
            Dungarpur: p.stockQuantity || 0,
          },
          categoryType: clampStr(p.categoryType, 48, 'DailyNeeds'),
          isActiveSeasonal: Boolean(p.isActiveSeasonal),
          isBlockedByAdmin: Boolean(p.isBlockedByAdmin),
          isDashboardAdminProduct: Boolean(
            p.isDashboardAdminProduct || p.vendorId === 'ADMIN_WAREHOUSE'
          ),
          customDeliveryFee:
            p.isDashboardAdminProduct || p.vendorId === 'ADMIN_WAREHOUSE'
              ? Math.max(0, Math.min(5000, Number(p.customDeliveryFee ?? 0)))
              : 0,
          ...(p.shelfRack ? { shelfRack: clampStr(p.shelfRack, 32) } : {}),
          updatedAt: serverTimestamp(),
        };

        if (existingProductIds.has(pId)) {
          batch.update(prodRef, baseFields);
        } else {
          batch.set(prodRef, {
            ...baseFields,
            createdAt: serverTimestamp(),
          });
        }
        count++;
      }

      await batch.commit();
      currentSession.isSyncing = false;
      currentSession.lastSyncedAt = new Date().toISOString();
      notifySessionListeners();
      return { success: true, count };
    } catch (error) {
      currentSession.isSyncing = false;
      notifySessionListeners();
      handleFirestoreError(error, OperationType.WRITE, 'products/branches/store_hours');
    }
  },

  async syncCustomerProfileToCloud(profile: CustomerProfile): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;

    const uid = sanitizeId(user.uid);
    const path = `customer_profiles/${uid}`;
    const docRef = doc(db, 'customer_profiles', uid);
    try {
      const snap = await getDoc(docRef);
      const basePayload = {
        ownerUid: uid,
        isRegistered: Boolean(profile.isRegistered),
        name: clampStr(profile.name, 120),
        phone: profile.phone ? sanitizePhone(profile.phone) : '',
        address: clampStr(profile.address, 300),
        selectedBranchId: sanitizeBranchId(profile.selectedBranchId),
        homeTown: clampStr(profile.homeTown || profile.selectedBranchId, 80),
        termsAccepted: Boolean(profile.termsAccepted),
        jurisdictionAccepted: clampStr(
          profile.jurisdictionAccepted || 'Gadhi Court (गाढ़ी कोर्ट)',
          80
        ),
        returnWalletBalance: Math.max(0, Math.min(500000, Number(profile.returnWalletBalance || 0))),
        updatedAt: serverTimestamp(),
      };

      if (!snap.exists()) {
        await setDoc(docRef, {
          ...basePayload,
          returnWalletBalance: 0,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, basePayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteCustomerProfileInCloud(): Promise<boolean> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return false;
    const uid = sanitizeId(user.uid);
    const path = `customer_profiles/${uid}`;
    try {
      await deleteDoc(doc(db, 'customer_profiles', uid));
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      return false;
    }
  },

  async syncCreateOrderToCloud(order: Order): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;

    const orderId = sanitizeId(order.orderId);
    const path = `orders/${orderId}`;
    const uid = sanitizeId(user.uid);

    const boundedItems = order.items.slice(0, 50).map((it) => ({
      productId: sanitizeId(it.productId),
      name: clampStr(it.name, 180, 'Item'),
      barcode: sanitizeId(it.barcode, 'SKU01').slice(0, 64),
      quantity: Math.max(1, Number(it.quantity || 1)),
      price: Math.max(0, Number(it.price || 0)),
    }));

    if (boundedItems.length === 0) return;

    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderId,
        ownerUid: uid,
        branchId: sanitizeBranchId(order.branchId),
        vendorId: sanitizeId(order.vendorId, 'VND-101'),
        customerName: clampStr(order.customer.name, 120, 'Customer'),
        customerPhone: sanitizePhone(order.customer.phone),
        customerAddress: clampStr(order.customer.address, 300, 'Banswara'),
        paymentMethod: order.payment.method === 'COD' ? 'COD' : 'UPI',
        status: 'Pending',
        itemTotal: Math.max(0, Number(order.pricing.itemTotal || 0)),
        deliveryCharge: Math.max(0, Number(order.pricing.deliveryCharge || 0)),
        totalAmount: Math.max(0, Number(order.pricing.totalAmount || 0)),
        returnWalletUsed: Math.max(0, Number(order.pricing.returnWalletUsed || 0)),
        payableAfterWallet: Math.max(
          0,
          Number(order.pricing.payableAfterWallet ?? order.pricing.totalAmount ?? 0)
        ),
        platformCommission: Math.max(0, Number(order.pricing.platformCommission || 0)),
        tcsAmount: Math.max(0, Number(order.pricing.tcsAmount || 0)),
        tdsAmount: Math.max(0, Number(order.pricing.tdsAmount || 0)),
        vendorPayout: Math.max(0, Number(order.pricing.vendorPayout || 0)),
        deliveryOtp:
          clampStr(order.riderWorkflow.deliveryOtp, 12, '').replace(/\D/g, '') || generateSecureOtp(),
        parcelBarcode: sanitizeId(order.riderWorkflow.parcelBarcode, `PKG-${orderId}`).slice(0, 64),
        items: boundedItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async syncCustomerCancelOrderToCloud(
    orderId: string,
    creditNoteNumber: string,
    creditNoteReason: string
  ): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;

    const cleanId = sanitizeId(orderId);
    const path = `orders/${cleanId}`;
    try {
      const ref = doc(db, 'orders', cleanId);
      const snap = await getDoc(ref);
      if (!snap.exists()) return;
      await updateDoc(ref, {
        status: 'Cancelled',
        creditNoteNumber: clampStr(creditNoteNumber, 64, 'CN-CAN'),
        creditNoteReason: clampStr(creditNoteReason, 240, 'Customer pre-dispatch cancellation'),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncAdminOrderUpdateToCloud(order: Order): Promise<void> {
    if (!canManageCloudBranchOps(sanitizeBranchId(order.branchId))) return;

    const cleanId = sanitizeId(order.orderId);
    const path = `orders/${cleanId}`;
    try {
      const ref = doc(db, 'orders', cleanId);
      const snap = await getDoc(ref);
      if (!snap.exists()) return;
      await updateDoc(ref, {
        status: order.riderWorkflow.status,
        platformCommission: Math.max(0, Number(order.pricing.platformCommission || 0)),
        tcsAmount: Math.max(0, Number(order.pricing.tcsAmount || 0)),
        tdsAmount: Math.max(0, Number(order.pricing.tdsAmount || 0)),
        vendorPayout: Math.max(0, Number(order.pricing.vendorPayout || 0)),
        ...(order.creditNote?.creditNoteNumber
          ? { creditNoteNumber: clampStr(order.creditNote.creditNoteNumber, 64) }
          : {}),
        ...(order.creditNote?.reason
          ? { creditNoteReason: clampStr(order.creditNote.reason, 240) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncSelfReturnCreateToCloud(req: SelfReturnRequest): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;

    const returnId = sanitizeId(req.selfReturnId);
    const orderId = sanitizeId(req.orderId);
    const path = `self_returns/${returnId}`;
    try {
      const orderSnap = await getDoc(doc(db, 'orders', orderId));
      if (!orderSnap.exists()) return;
      await setDoc(doc(db, 'self_returns', returnId), {
        returnId,
        ownerUid: sanitizeId(user.uid),
        orderId,
        branchId: sanitizeBranchId(req.branchId),
        reason: clampStr(req.reason, 240, 'Self return'),
        refundAmount: Math.max(0, Math.min(500000, Number(req.refundAmount || 0))),
        status: 'PendingDropoff',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async syncProductUpsertToCloud(product: Product): Promise<void> {
    if (!canEditCloudCatalog()) return;

    const pId = sanitizeId(product.productId);
    const path = `products/${pId}`;
    try {
      const ref = doc(db, 'products', pId);
      const snap = await getDoc(ref);
      const payload = {
        productId: pId,
        vendorId: sanitizeId(product.vendorId, 'VND-101'),
        name: clampStr(product.name, 180, 'Product'),
        barcode: sanitizeId(product.barcode, pId).slice(0, 64),
        photoUrl: clampStr(product.photoUrl, 600),
        price: Math.max(0, Math.min(1000000, Number(product.price || 0))),
        stockQuantity: Math.max(0, Math.min(1000000, Number(product.stockQuantity || 0))),
        branchStock: product.branchStock || {
          Banswara: product.stockQuantity || 0,
          Sagwara: product.stockQuantity || 0,
          Dungarpur: product.stockQuantity || 0,
        },
        categoryType: clampStr(product.categoryType, 48, 'DailyNeeds'),
        isActiveSeasonal: Boolean(product.isActiveSeasonal),
        isBlockedByAdmin: Boolean(product.isBlockedByAdmin),
        isDashboardAdminProduct: Boolean(
          product.isDashboardAdminProduct || product.vendorId === 'ADMIN_WAREHOUSE'
        ),
        customDeliveryFee:
          product.isDashboardAdminProduct || product.vendorId === 'ADMIN_WAREHOUSE'
            ? Math.max(0, Math.min(5000, Number(product.customDeliveryFee ?? 0)))
            : 0,
        ...(product.shelfRack ? { shelfRack: clampStr(product.shelfRack, 32) } : {}),
        updatedAt: serverTimestamp(),
      };
      if (!snap.exists()) {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(ref, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async syncBranchSettingToCloud(setting: SystemSetting): Promise<void> {
    const bId = sanitizeBranchId(setting.branchId);
    const access = currentSession.cloudStaffAccess;
    const allowed =
      isGlobalCloudManager() ||
      Boolean(access && access.status === 'active' && access.role === 'BranchManager' && access.branchId === bId);
    if (!allowed) return;

    const path = `branches/${bId}`;
    try {
      const gstinClean = String(setting.gstin || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 32);
      await setDoc(doc(db, 'branches', bId), {
        branchId: bId,
        name: clampStr(`Dashly Super Mall (${bId})`, 120),
        manualDeliveryCharge: Math.max(
          0,
          Math.min(5000, Number(setting.manualDeliveryCharge ?? 0))
        ),
        billingFirmName: clampStr(setting.billingFirmName || `Dashly Super Mall (${bId})`, 160),
        gstin: gstinClean,
        maxCodCashLimitPerRider: Math.max(
          0,
          Math.min(100000, Number(setting.maxCodCashLimitPerRider ?? 1000))
        ),
        customerCareNumber: sanitizePhone(setting.customerCareNumber || '+91-1800-296-1001'),
        riderSupportNumber: sanitizePhone(setting.riderSupportNumber || '+91-1800-296-1002'),
        vendorHelplineNumber: sanitizePhone(setting.vendorHelplineNumber || '+91-1800-296-1003'),
        tradeLicenseNo: clampStr(setting.tradeLicenseNo || '12221034000189', 48),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async syncStoreHoursToCloud(vendor: User): Promise<void> {
    const bId = sanitizeBranchId(vendor.branchId);
    if (!canManageCloudBranchOps(bId)) return;

    const vId = sanitizeId(vendor.userId);
    const path = `store_hours/${vId}`;
    const rawTime = String(vendor.closingTime || '21:30').trim();
    const validClosing = /^[0-9:]{4,5}$/.test(rawTime) ? rawTime : '21:30';
    try {
      await setDoc(doc(db, 'store_hours', vId), {
        vendorId: vId,
        branchId: bId,
        shopName: clampStr(vendor.shopName || vendor.name, 160, 'Dashly Store'),
        closingTime: validClosing,
        isClosed: Boolean(vendor.isClosed),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async syncStaffUserToCloud(staff: StaffUser): Promise<void> {
    const rawBranch = String(staff.branchId || 'Banswara');
    const validBranch = rawBranch === 'ALL' ? 'ALL' : sanitizeBranchId(rawBranch);
    if (!canManageCloudStaffRecord(staff.role, validBranch)) return;

    const staffId = sanitizeId(staff.userId);
    const path = `staff_roster/${staffId}`;
    const rawPhone = String(staff.phone || '9414000001')
      .replace(/[^0-9+\-\s]/g, '')
      .trim()
      .slice(0, 24);
    const validPhone = rawPhone.length >= 10 ? rawPhone : '9414000001';
    const rawPass = String(staff.password || '').trim();
    const hashedOrMarker = !rawPass
      ? 'PASSWORD_RESET_REQUIRED'
      : isNonLoginMarker(rawPass) || isHashedCredential(rawPass)
      ? rawPass
      : hashCredential(rawPass);
    const safePassword = clampStr(hashedOrMarker, 160, 'PASSWORD_RESET_REQUIRED');

    try {
      const ref = doc(db, 'staff_roster', staffId);
      const snap = await getDoc(ref);
      const payload = {
        userId: staffId,
        name: clampStr(staff.name, 120, 'Dashly Staff'),
        phone: validPhone,
        ...(staff.email ? { email: clampStr(staff.email, 160) } : {}),
        password: safePassword,
        role: clampStr(staff.role, 48, 'WarehouseStaff'),
        ...(staff.customRoleTitle
          ? { customRoleTitle: clampStr(staff.customRoleTitle, 80) }
          : {}),
        requiresPortalLogin:
          typeof staff.requiresPortalLogin === 'boolean' ? staff.requiresPortalLogin : true,
        ...(staff.shiftTiming ? { shiftTiming: clampStr(staff.shiftTiming, 64) } : {}),
        ...(staff.addedBy ? { addedBy: clampStr(staff.addedBy, 120) } : {}),
        branchId: validBranch,
        status: staff.status === 'blocked' ? 'blocked' : 'active',
        ...(typeof staff.monthlyBasicSalary === 'number' && staff.monthlyBasicSalary >= 0
          ? { monthlyBasicSalary: Math.min(500000, Math.round(staff.monthlyBasicSalary)) }
          : {}),
        updatedAt: serverTimestamp(),
      };
      if (!snap.exists()) {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(ref, payload);
      }

      // Sync Zero-Trust Multi-Device Cloud Access record when a real Google email is linked
      const emailLower = String(staff.email || '').trim().toLowerCase();
      if (
        isValidCloudStaffEmail(emailLower) &&
        isCloudEligibleRole(staff.role) &&
        canWriteStaffCloudAccessDoc(staff.role, validBranch)
      ) {
        const accessRef = doc(db, 'staff_cloud_access', emailLower);
        const accessSnap = await getDoc(accessRef);
        const accessPayload = {
          email: emailLower,
          staffUserId: staffId,
          name: clampStr(staff.name, 120, 'Dashly Staff'),
          role: staff.role,
          branchId: validBranch,
          status:
            staff.status === 'blocked' || staff.requiresPortalLogin === false
              ? ('blocked' as const)
              : ('active' as const),
          updatedAt: serverTimestamp(),
        };
        if (!accessSnap.exists()) {
          await setDoc(accessRef, { ...accessPayload, createdAt: serverTimestamp() });
        } else {
          await updateDoc(accessRef, accessPayload);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async revokeStaffCloudEmailAccess(oldEmail: string): Promise<void> {
    const emailLower = String(oldEmail || '').trim().toLowerCase();
    if (!isValidCloudStaffEmail(emailLower)) return;
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) return;
    const accessRef = doc(db, 'staff_cloud_access', emailLower);
    try {
      const snap = await getDoc(accessRef);
      if (!snap.exists()) return;
      const raw = snap.data();
      const roleStr = String(raw.role || '');
      const branchStr = String(raw.branchId || 'Banswara');
      if (!isCloudEligibleRole(roleStr) || !canWriteStaffCloudAccessDoc(roleStr, branchStr)) {
        return;
      }
      await updateDoc(accessRef, {
        status: 'blocked',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if caller doesn't have access to old email record
    }
  },

  async syncAttendanceLogToCloud(record: StaffAttendanceRecord): Promise<void> {
    const bId = sanitizeBranchId(record.branchId);
    if (!canManageCloudBranchOps(bId)) return;

    const attendanceId = sanitizeId(record.attendanceId);
    const staffUserId = sanitizeId(record.staffUserId);
    const path = `attendance_logs/${attendanceId}`;
    const rawPhone = String(record.staffPhone || '9414000001')
      .replace(/[^0-9+\-\s]/g, '')
      .trim()
      .slice(0, 24);
    const validPhone = rawPhone.length >= 10 ? rawPhone : '9414000001';
    const rawDate = String(record.dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const validDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);

    try {
      const ref = doc(db, 'attendance_logs', attendanceId);
      const snap = await getDoc(ref);
      const payload = {
        attendanceId,
        staffUserId,
        staffName: clampStr(record.staffName, 120, 'Dashly Staff'),
        staffPhone: validPhone,
        staffRole: clampStr(record.staffRole, 64, 'WarehouseStaff'),
        branchId: bId,
        dateStr: validDate,
        checkInTime: clampStr(record.checkInTime, 48, new Date().toISOString()),
        ...(record.checkOutTime ? { checkOutTime: clampStr(record.checkOutTime, 48) } : {}),
        ...(typeof record.totalHoursWorked === 'number'
          ? {
              totalHoursWorked: Math.max(
                0,
                Math.min(48, Math.round(record.totalHoursWorked * 100) / 100)
              ),
            }
          : {}),
        isLate: Boolean(record.isLate),
        status: record.status === 'Checked_Out' ? 'Checked_Out' : 'Present_OnDuty',
        updatedAt: serverTimestamp(),
      };
      if (!snap.exists()) {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(ref, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async syncCreateJobApplicationToCloud(
    app: JobApplication
  ): Promise<{ synced: boolean; error?: string }> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) {
      return {
        synced: false,
        error: 'क्लाउड सेव के लिए Google वेरिफिकेशन आवश्यक है।',
      };
    }

    const applicationId = sanitizeId(app.applicationId, `APP-${Date.now()}`);
    const ownerUid = sanitizeId(user.uid);
    const path = `job_applications/${applicationId}`;
    const rawPhone = String(app.phone || '')
      .replace(/[^0-9+\-\s]/g, '')
      .trim()
      .slice(0, 24);
    const validPhone = rawPhone.length >= 10 ? rawPhone : '9414000000';
    const validName = clampStr(app.applicantName, 120, 'Applicant');
    const validCity = clampStr(app.cityAddress, 240, 'Banswara');
    const validEdu = clampStr(app.education, 160, '12th Pass');

    const payload: Record<string, unknown> = {
      applicationId: applicationId.length >= 4 ? applicationId : `APP_${applicationId}`,
      ownerUid,
      applicationType: app.applicationType === 'Internship' ? 'Internship' : 'FullTimeJob',
      positionRole: app.positionRole,
      internshipDuration:
        app.applicationType === 'Internship'
          ? app.internshipDuration === '3_Months' ||
            app.internshipDuration === '6_Months' ||
            app.internshipDuration === '12_Months'
            ? app.internshipDuration
            : '3_Months'
          : 'None',
      branchId: sanitizeCloudBranchId(app.branchId),
      applicantName: validName.length >= 2 ? validName : 'Dashly Applicant',
      phone: validPhone,
      cityAddress: validCity.length >= 2 ? validCity : 'Banswara, Rajasthan',
      education: validEdu.length >= 2 ? validEdu : '12th Pass',
      status: 'New',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (app.email && app.email.trim()) {
      payload.email = clampStr(app.email, 160);
    } else if (user.email) {
      payload.email = clampStr(user.email, 160);
    }
    if (app.experienceSummary && app.experienceSummary.trim()) {
      payload.experienceSummary = clampStr(app.experienceSummary, 600);
    }
    if (app.expectedSalaryOrStipend && app.expectedSalaryOrStipend.trim()) {
      payload.expectedSalaryOrStipend = clampStr(app.expectedSalaryOrStipend, 64);
    }

    try {
      await setDoc(doc(db, 'job_applications', String(payload.applicationId)), payload);
      return { synced: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`Job application cloud sync notice (${path}):`, msg);
      return { synced: false, error: msg };
    }
  },

  async syncUpdateJobApplicationToCloud(
    app: JobApplication
  ): Promise<{ synced: boolean; error?: string }> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) {
      return { synced: false, error: 'Google साइन-इन सक्रिय नहीं है।' };
    }
    const isGlobalMgr = isGlobalCloudManager();
    const access = currentSession.cloudStaffAccess;
    const isOwnBranchMgr = Boolean(
      access &&
        access.status === 'active' &&
        access.role === 'BranchManager' &&
        access.branchId === app.branchId
    );
    if (!isGlobalMgr && !isOwnBranchMgr) {
      return { synced: false, error: 'क्लाउड अपडेट की अनुमति केवल Admin/Manager को है।' };
    }

    const applicationId = sanitizeId(app.applicationId);
    const path = `job_applications/${applicationId}`;
    const patch: Record<string, unknown> = {
      status: app.status,
      updatedAt: serverTimestamp(),
    };
    if (app.interviewNote !== undefined) {
      patch.interviewNote = clampStr(app.interviewNote, 300);
    }
    if (app.certificateNumber) {
      patch.certificateNumber = clampStr(app.certificateNumber, 64);
    }
    if (app.startDate) {
      patch.startDate = clampStr(app.startDate, 32);
    }
    if (app.endDate) {
      patch.endDate = clampStr(app.endDate, 32);
    }

    try {
      await updateDoc(doc(db, 'job_applications', applicationId), patch);
      return { synced: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`Job application cloud update notice (${path}):`, msg);
      return { synced: false, error: msg };
    }
  },

  async syncPayrollRecordToCloud(
    record: StaffPayrollRecord
  ): Promise<{ synced: boolean; error?: string }> {
    if (!isGlobalCloudManager()) {
      return {
        synced: false,
        error: 'सैलरी रिकॉर्ड क्लाउड में सेव करने की अनुमति केवल Master Admin या General Manager को है।',
      };
    }

    const cleanId = sanitizeId(record.payrollId, `PAY_${Date.now()}`);
    const payrollId = cleanId.length >= 6 ? cleanId : `PAY_${cleanId}`;
    const path = `staff_payroll/${payrollId}`;
    const rawPhone = String(record.staffPhone || '9414000001')
      .replace(/[^0-9+\-\s]/g, '')
      .trim()
      .slice(0, 24);
    const validPhone = rawPhone.length >= 10 ? rawPhone : '9414000001';
    const rawMonth = String(record.monthKey || new Date().toISOString().slice(0, 7)).slice(0, 7);
    const validMonth = /^[0-9]{4}-[0-9]{2}$/.test(rawMonth)
      ? rawMonth
      : new Date().toISOString().slice(0, 7);
    const cleanSlip = sanitizeId(record.slipNumber, `SAL-${validMonth.replace('-', '')}-001`).slice(
      0,
      64
    );
    const slipNumber = cleanSlip.length >= 4 ? cleanSlip : `SAL-${cleanSlip}`;

    const basePayload: Record<string, unknown> = {
      payrollId,
      monthKey: validMonth,
      slipNumber,
      staffUserId: sanitizeId(record.staffUserId, 'STAFF_01'),
      staffName: clampStr(record.staffName, 120, 'Dashly Staff'),
      staffPhone: validPhone,
      staffRole: clampStr(record.staffRole, 80, 'WarehouseStaff'),
      branchId: sanitizeCloudBranchId(record.branchId),
      monthlyBasicSalary: Math.max(0, Math.min(500000, Math.round(Number(record.monthlyBasicSalary || 0)))),
      totalDaysInMonth: Math.max(28, Math.min(31, Math.round(Number(record.totalDaysInMonth || 30)))),
      paidOffDays: Math.max(0, Math.min(31, Number(record.paidOffDays || 0))),
      presentDays: Math.max(0, Math.min(31, Number(record.presentDays || 0))),
      lateDays: Math.max(0, Math.min(31, Math.round(Number(record.lateDays || 0)))),
      totalHoursWorked: Math.max(0, Math.min(744, Math.round(Number(record.totalHoursWorked || 0) * 100) / 100)),
      payableDays: Math.max(0, Math.min(31, Number(record.payableDays || 0))),
      earnedBasic: Math.max(0, Math.min(500000, Math.round(Number(record.earnedBasic || 0)))),
      overtimeBonus: Math.max(0, Math.min(200000, Math.round(Number(record.overtimeBonus || 0)))),
      advanceDeduction: Math.max(0, Math.min(500000, Math.round(Number(record.advanceDeduction || 0)))),
      lateOtherDeduction: Math.max(0, Math.min(200000, Math.round(Number(record.lateOtherDeduction || 0)))),
      netPayableSalary: Math.max(0, Math.min(700000, Math.round(Number(record.netPayableSalary || 0)))),
      status: record.status === 'Paid' ? 'Paid' : 'Draft',
      updatedAt: serverTimestamp(),
    };

    if (
      record.paymentMethod === 'CASH' ||
      record.paymentMethod === 'UPI' ||
      record.paymentMethod === 'BANK_TRANSFER'
    ) {
      basePayload.paymentMethod = record.paymentMethod;
    }
    if (record.paymentReference && record.paymentReference.trim()) {
      basePayload.paymentReference = clampStr(record.paymentReference, 120);
    }
    if (record.paidAt && record.paidAt.trim()) {
      basePayload.paidAt = clampStr(record.paidAt, 48);
    }
    if (record.paidBy && record.paidBy.trim()) {
      basePayload.paidBy = clampStr(record.paidBy, 120);
    }
    if (record.notes && record.notes.trim()) {
      basePayload.notes = clampStr(record.notes, 300);
    }

    try {
      const ref = doc(db, 'staff_payroll', payrollId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, { ...basePayload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(ref, basePayload);
      }
      return { synced: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`Staff payroll cloud sync notice (${path}):`, msg);
      return { synced: false, error: msg };
    }
  },

  async deletePayrollRecordInCloud(payrollId: string): Promise<void> {
    if (!currentSession.isMasterAdmin) return;
    const cleanId = sanitizeId(payrollId);
    const path = `staff_payroll/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'staff_payroll', cleanId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async purgeCloudDemoDataAndZeroStock(): Promise<{
    success: boolean;
    deletedOrders: number;
    deletedCustomers: number;
    zeroedProducts: number;
    error?: string;
  }> {
    const user = auth.currentUser;
    if (!user || !user.emailVerified || user.email !== BOOTSTRAPPED_ADMIN_EMAIL) {
      return {
        success: false,
        deletedOrders: 0,
        deletedCustomers: 0,
        zeroedProducts: 0,
        error: 'क्लाउड डेटा 0-0 रीसेट करने के लिए कृपया पहले Master Admin जीमेल (dammam7071@gmail.com) से साइन-इन करें।',
      };
    }

    currentSession.isSyncing = true;
    currentSession.cloudError = null;
    notifySessionListeners();

    let deletedOrders = 0;
    let deletedCustomers = 0;
    let zeroedProducts = 0;

    try {
      // 1. Delete self_returns first
      try {
        const selfReturnsSnap = await getDocs(collection(db, 'self_returns'));
        for (const d of selfReturnsSnap.docs) {
          await deleteDoc(d.ref);
        }
      } catch (e) {
        console.warn('Purge self_returns notice:', e);
      }

      // 2. Delete all demo orders
      const ordersSnap = await getDocs(collection(db, 'orders'));
      for (const d of ordersSnap.docs) {
        await deleteDoc(d.ref);
        deletedOrders += 1;
      }

      // 3. Delete all demo customer profiles
      const customersSnap = await getDocs(collection(db, 'customer_profiles'));
      for (const d of customersSnap.docs) {
        await deleteDoc(d.ref);
        deletedCustomers += 1;
      }

      // 4. Delete old staff_roster & attendance_logs
      try {
        const staffSnap = await getDocs(collection(db, 'staff_roster'));
        for (const d of staffSnap.docs) {
          await deleteDoc(d.ref);
        }
      } catch (e) {
        console.warn('Purge staff_roster notice:', e);
      }
      try {
        const attSnap = await getDocs(collection(db, 'attendance_logs'));
        for (const d of attSnap.docs) {
          await deleteDoc(d.ref);
        }
      } catch (e) {
        console.warn('Purge attendance_logs notice:', e);
      }

      // 5. Set ALL cloud products stock to 0 across all 3 hubs (keeping photos intact; delete legacy invalid docs)
      const productsSnap = await getDocs(collection(db, 'products'));
      for (const d of productsSnap.docs) {
        try {
          await updateDoc(d.ref, {
            stockQuantity: 0,
            branchStock: { Banswara: 0, Sagwara: 0, Dungarpur: 0 },
            updatedAt: serverTimestamp(),
          });
          zeroedProducts += 1;
        } catch {
          // If a legacy product doc has outdated fields failing rules validation, remove it cleanly
          await deleteDoc(d.ref);
          zeroedProducts += 1;
        }
      }

      currentSession.cloudOrderCount = 0;
      currentSession.cloudCustomerCount = 0;
      currentSession.isSyncing = false;
      currentSession.lastSyncedAt = new Date().toISOString();
      notifySessionListeners();

      return {
        success: true,
        deletedOrders,
        deletedCustomers,
        zeroedProducts,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      currentSession.isSyncing = false;
      currentSession.cloudError = msg;
      notifySessionListeners();
      return {
        success: false,
        deletedOrders,
        deletedCustomers,
        zeroedProducts,
        error: msg,
      };
    }
  },

  /**
   * Live Pre-Checkout Cloud Stock Re-Check (with strict timeout guard).
   * Reads fresh server stock for every product in the cart right before order creation
   * so stale browser tabs cannot oversell out-of-stock items.
   */
  async verifyLiveProductsStockFromCloud(
    productIds: string[],
    timeoutMs = 4500
  ): Promise<{
    checkedFromCloud: boolean;
    timedOut: boolean;
    snapshots: Record<
      string,
      {
        stockQuantity: number;
        branchStock?: Record<string, number>;
        isBlockedByAdmin?: boolean;
      }
    >;
  }> {
    const uniqueIds = Array.from(
      new Set(
        (productIds || [])
          .map((id) => sanitizeId(id, ''))
          .filter((id) => id.length >= 1)
      )
    );
    if (uniqueIds.length === 0) {
      return { checkedFromCloud: false, timedOut: false, snapshots: {} };
    }

    const fetchAll = async () => {
      const snapshots: Record<
        string,
        {
          stockQuantity: number;
          branchStock?: Record<string, number>;
          isBlockedByAdmin?: boolean;
        }
      > = {};
      let foundAny = false;

      await Promise.all(
        uniqueIds.map(async (pid) => {
          const ref = doc(db, 'products', pid);
          try {
            let snap;
            try {
              snap = await getDocFromServer(ref);
            } catch {
              snap = await getDoc(ref);
            }
            if (snap.exists()) {
              const raw = snap.data() as Record<string, unknown>;
              const rawBranch =
                raw.branchStock && typeof raw.branchStock === 'object'
                  ? (raw.branchStock as Record<string, unknown>)
                  : undefined;
              const cleanBranchStock: Record<string, number> | undefined = rawBranch
                ? {
                    Banswara: Math.max(0, Number(rawBranch.Banswara || 0)),
                    Sagwara: Math.max(0, Number(rawBranch.Sagwara || 0)),
                    Dungarpur: Math.max(0, Number(rawBranch.Dungarpur || 0)),
                  }
                : undefined;
              snapshots[pid] = {
                stockQuantity: Math.max(0, Number(raw.stockQuantity ?? 0)),
                branchStock: cleanBranchStock,
                isBlockedByAdmin: Boolean(raw.isBlockedByAdmin),
              };
              foundAny = true;
            }
          } catch {
            // Non-fatal: individual doc network failure falls back gracefully to cached stock
          }
        })
      );

      return { checkedFromCloud: foundAny, timedOut: false, snapshots };
    };

    try {
      let timerId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<{
        checkedFromCloud: boolean;
        timedOut: boolean;
        snapshots: Record<
          string,
          {
            stockQuantity: number;
            branchStock?: Record<string, number>;
            isBlockedByAdmin?: boolean;
          }
        >;
      }>((resolve) => {
        timerId = setTimeout(() => {
          resolve({ checkedFromCloud: false, timedOut: true, snapshots: {} });
        }, Math.max(1500, timeoutMs));
      });

      const res = await Promise.race([fetchAll(), timeoutPromise]);
      if (timerId !== undefined) clearTimeout(timerId);
      return res;
    } catch {
      return { checkedFromCloud: false, timedOut: false, snapshots: {} };
    }
  },
};
